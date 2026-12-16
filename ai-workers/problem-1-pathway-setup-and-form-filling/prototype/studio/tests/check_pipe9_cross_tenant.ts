// L-PIPE9 P8 (P-946; Release 1 row R1.3 Walls between firms): the cross-tenant denial suite. Built on the R1.3 walls
// suites (check_csw3_firm_scope.ts W1's two Sample firms side by side, check_csnt1t_person_timeline.ts's staff sign-in,
// the route finder tests/lib/routes.ts that route-sweep.ts and route-walk.ts use); no new harness.
//   Setup: firm B (sample-solo) writes its own rows through the API as its own people: a case with a second person, case
//     and client notes, a lead, a prospect and its note, a link sent to its client; firm A (sample-firm) a case and a
//     client link its person signs in on. Then every row of firm B in every table with a firm_id (the database read as
//     the owner) is firm B's id set, with B's text markers.
//   X1 every GET route the API declares on a firm-scoped plane is called as firm A's three kinds of caller: a staff
//      bearer token (PF-4's local stand-in), the simulated officer and client (x-actor), and on /api/link a client link
//      session; each path parameter filled with firm B's ids (by the segment before it, then B's case id everywhere).
//      FAIL when any answer carries a firm B id or marker, whatever its status.
//   X2 the same walk as firm B's own staff reads B's rows on many routes (the probe can see a leak: a walk that never
//      meets B's ids proves nothing), and firm A's own case is read by A.
//   X3 API keys: no route takes a firm API key today (developer API keys are row X-5, not built); a credential of that
//      kind appearing in api/src fails here until this suite walks it.
//   Exempt (EXEMPT below, each with its reason): planes that are not firm-scoped (public pages, the system console,
//   provider webhooks, health) and the local-only demo tools.
// Mutation (run on a throwaway copy, 8 Dec): with the case list's firm filter removed (runtime.ts, the case list's
// "firmId: listFirm"; runtime_case has no database wall on main yet), X1 fails naming GET /runtime/cases. The case read's
// own check (runtime.ts) is backed by a second one (whole()), and every forced database wall lifted at once leaks
// nothing either: the app's checks hold; both survive a single removal, so neither is this suite's mutation. Every value is Sample. No model call, US$0, never :4400.
//   zsh studio/tools/isolated.sh pipe9_tenant 4614 start PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pipe9_cross_tenant.ts 4614 xr_studio_pipe9_tenant
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { routes } from "./lib/routes.ts";

const STUDIO = join(import.meta.dirname, "..");
const PORT = Number(process.argv[2] ?? 4614), DB = process.argv[3] ?? "xr_studio_pipe9_tenant", BASE = `http://127.0.0.1:${PORT}`;
if (PORT === 4400 || !/^xr_studio_[a-z0-9_]+$/.test(DB) || /^xr_studio_(demo|screens|forms|runtime|evidence|qa)$/.test(DB)) { console.log("refused: an isolated copy only, never the demo or a lane's database"); process.exit(2); }
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-XAtqc", q], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 1500)}` : ""}`); return !!c; };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other API checks
type Res = { status: number; body: any; text: string };
type Who = { token?: string; actor?: string; link?: string };
const call = async (method: string, path: string, json?: unknown, o: Who = {}): Promise<Res> => {
  try {
    const r = await fetch(`${BASE}/api${path}`, {
      method, redirect: "manual", signal: AbortSignal.timeout(20_000),
      headers: { "content-type": "application/json", ...(o.actor ? { "x-actor": o.actor } : {}), ...(o.token ? { authorization: `Bearer ${o.token}` } : {}), ...(o.link ? { authorization: `Bearer ${o.link}` } : {}) },
      body: json === undefined ? undefined : JSON.stringify(json),
    });
    const text = await r.text();
    return { status: r.status, text, body: text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null };
  } catch (e) { return { status: 0, text: "", body: String(e) }; }
};
const signIn = async (firmKey: string, email: string) => (await call("POST", "/platform/session/local", { firmKey, email, secondStep: true })).body?.token as string | undefined;
const run = Date.now().toString(36), MARK_B = `P9B${run}`;
const until = async (f: () => Promise<boolean>, ms = 30_000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };   // Flaky-reason: a bounded poll for a condition (the demo inbox's mail is sent after the answer), returns at once when it holds, never a retry of a check
const inbox = async (address: string) => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(address)}`)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
const tokenIn = (m: { kind: string; link?: string }[]) => /#t=([A-Za-z0-9_-]{43})/.exec(m.find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
const codeIn = (m: { kind: string; body?: string }[]) => (/code is (\d{3}) (\d{3})/.exec(m.find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");

/** Planes that are not firm-scoped, and local-only tools: never walked, each with its reason. */
export const EXEMPT: [RegExp, string][] = [
  [/^\/api\/public(\/|$)/, "public pages: a stranger's door, a token or a slug is the key (route-walk.ts walks them signed out)"],
  [/^\/api\/system(\/|$)/, "the system console: ExpatReady's own staff across firms by design (SystemSignIn; route-walk.ts proves a firm's token is refused there)"],
  [/^\/api\/hooks(\/|$)/, "provider webhooks: no person, POST only"],
  [/^\/api\/health(\/|$)/, "health: no firm data"],
  [/^\/api\/demo(\/|$)/, "the local demo tools (inbox, reset, load): local copies only, refused in the cloud (PLATFORM_IDENTITY=local)"],
];
const exempt = (p: string) => EXEMPT.find(([rx]) => rx.test(p))?.[1] ?? null;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** Every firm B id and marker an answer carries (empty: none). */
export const leaks = (text: string, ids: Set<string>, marks: string[]) => [...new Set([...(text.match(UUID) ?? []).map((u) => u.toLowerCase()).filter((u) => ids.has(u)), ...marks.filter((m) => text.includes(m))])];
const singular = (s: string) => s === "people" ? "person" : s.replace(/ies$/, "y").replace(/(ch|sh|x)es$/, "$1").replace(/s$/, "");
/** The value for each path parameter: by the segment before it (cases → runtime_case …), else B's case id. */
export function fill(path: string, pool: Map<string, string>, fallback: string): string {
  const segs = path.split("/");
  return segs.map((s, i) => {
    if (!s.startsWith(":")) return s;
    const before = singular((segs[i - 1] ?? "").replace(/-/g, "_")), name = s.slice(1).replace(/\?$/, "");
    if (/firmkey/i.test(name)) return pool.get("@firmKey") ?? fallback;
    const want = /person|subject/i.test(name) ? "@subject" : /staff/i.test(name) ? "platform_staff" : before;
    return pool.get(want) ?? pool.get(`*${want}`) ?? fallback;
  }).join("/");
}

function selfTest(): number {
  const ids = new Set(["11111111-1111-4111-8111-111111111111"]);
  const pool = new Map([["case", "c"], ["@subject", "s"], ["@firmKey", "sample-solo"], ["*invoice", "i"], ["platform_staff", "st"]]);
  const cases: [string, boolean][] = [
    ["a B id in an answer is a leak, any case", leaks('{"x":"11111111-1111-4111-8111-111111111111"}', ids, []).length === 1 && leaks('"11111111-1111-4111-8111-111111111111".toUpperCase', new Set(["11111111-1111-4111-8111-111111111111"]), []).length === 1],
    ["an upper-case B id is a leak", leaks("11111111-1111-4111-8111-111111111111".toUpperCase(), ids, []).length === 1],
    ["a B marker is a leak", leaks("note P9Bxyz", ids, ["P9Bxyz"]).length === 1],
    ["another id is no leak", leaks('{"x":"22222222-2222-4222-8222-222222222222"}', ids, ["P9Bxyz"]).length === 0],
    ["cases/:id gets B's case", fill("/api/runtime/cases/:id/prepare", pool, "f") === "/api/runtime/cases/c/prepare"],
    ["people/:personId gets B's subject", fill("/api/runtime/cases/:id/people/:personId", pool, "f") === "/api/runtime/cases/c/people/s"],
    ["firms/:firmKey gets B's key", fill("/api/runtime/firms/:firmKey", pool, "f") === "/api/runtime/firms/sample-solo"],
    ["invoices/:id gets B's invoice (a table ending in invoice)", fill("/api/front-office/invoices/:id", pool, "f") === "/api/front-office/invoices/i"],
    ["staff/:staffId gets B's staff", fill("/api/platform/staff/:staffId", pool, "f") === "/api/platform/staff/st"],
    ["an unknown segment falls back to B's case", fill("/api/x/widgets/:id", pool, "f") === "/api/x/widgets/f"],
    ["X3's census: a request's x-api-key header or a key guard counts, an outgoing provider key does not", INBOUND_KEY.test('@Headers("x-api-key") k: string') && INBOUND_KEY.test("class ApiKeyGuard {}") && !INBOUND_KEY.test('headers: { "X-API-KEY": this.key }') && !INBOUND_KEY.test("PLATFORM_BOLDSIGN_API_KEY")],
    ["the public plane, the system console, webhooks and the demo tools are exempt", !!exempt("/api/public/x") && !!exempt("/api/system/x") && !!exempt("/api/hooks/x") && !!exempt("/api/demo/inbox") && !exempt("/api/runtime/cases")],
  ];
  let bad = 0;
  for (const [n, c] of cases) { console.log(`${c ? "ok  " : "FAIL"}  ${n}`); bad += c ? 0 : 1; }
  console.log(bad ? `FAIL  ${bad} self-test case(s)` : `PASS  cross-tenant self-test, ${cases.length} cases`);
  return bad ? 1 : 0;
}

/** X3: what would let a caller in with a firm API key: api/src reading an API-key header from a request, or an API-key
 *  guard or table (an outgoing provider key, such as BoldSign's, sent by the app, is not one). */
export const INBOUND_KEY = /@Headers\(\s*["'`]x-api-key|headers\s*\[\s*["'`]x-api-key|\.header\(\s*["'`]x-api-key|ApiKeyGuard|firm_?api_?keys?\b|firmApiKey|developerApiKey/i;
function apiKeyCredentials(): string[] {
  const out: string[] = [], walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.ts$/.test(f) && !/\.test\.ts$/.test(f) && INBOUND_KEY.test(readFileSync(p, "utf8"))) out.push(p.slice(STUDIO.length + 1)); } };
  walk(join(STUDIO, "api", "src"));
  return [...out, ...sql("select table_name from information_schema.tables where table_schema = 'public' and table_name ~* 'api_?key'").split("\n").filter(Boolean).map((t) => `table ${t}`)];
}

async function main(): Promise<number> {
  // ---- setup: both firms write their own rows through the API
  // Visitor visa released on the copy, as check_csw3_firm_scope.ts finds it (setup_visitor_visa.ts when it is not).
  const openable = async () => ((await call("GET", "/runtime/openable", undefined, { actor: "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
  let vvRow = await openable();
  if (!vvRow) {
    execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 });
    vvRow = await openable();
  }
  if (!ok("setup: Visitor visa is released on this copy (a case can open)", !!vvRow)) return 1;
  const vv = vvRow.combination_id as string;
  const ownerOf = (key: string) => sql(`select s.email from platform_staff s join platform_firm f on f.id = s.firm_id join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where f.key = '${key}' and g.role = 'OWNER' and s.status = 'ACTIVE' order by s.email limit 1`);
  const tA = await signIn("sample-firm", ownerOf("sample-firm")), tB = await signIn("sample-solo", ownerOf("sample-solo"));
  const FIRM_B = sql("select id from platform_firm where key = 'sample-solo'"), FIRM_A = sql("select id from platform_firm where key = 'sample-firm'");
  const open = async (actor: string, client: string, name: string) => (await call("POST", "/runtime/cases", { combinationId: vv, reference: `PIPE9-${run}-${randomUUID().slice(0, 4)}`, clientActor: client, principal: { displayName: name } }, { actor })).body ?? {};
  const kA = await open("user-O", "user-P", `Sample A ${run}`), kB = await open("user-S", "user-Q", `Sample ${MARK_B} B`);
  const pA = kA.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string, pB = kB.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
  ok("setup: firm A and firm B staff sign in, and each opens a case in its own firm", !!tA && !!tB && !!kA.id && !!kB.id && sql(`select string_agg(f.key, ',' order by f.key) from runtime_case c join platform_firm f on f.id = c.firm_id where c.id in ('${kA.id}', '${kB.id}')`) === "sample-firm,sample-solo", { tA: !!tA, tB: !!tB, kA: kA.id, kB: kB.id });
  const sB = (await call("POST", `/runtime/cases/${kB.id}/people`, { role: "spouse_or_partner", displayName: `Sample ${MARK_B} Partner` }, { actor: "user-S" })).body?.subject_id as string;
  const notes = [await call("POST", `/runtime/cases/${kB.id}/notes`, { text: `Case note ${MARK_B}` }, { token: tB }),
    await call("POST", `/runtime/clients/${sql(`select client_id from runtime_case where id = '${kB.id}'`)}/notes`, { text: `Client note ${MARK_B}` }, { token: tB })];
  const lead = await call("POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: `Lead${MARK_B}`, familyName: "Sample", email: `lead.${run}@pipe9-b.example.org`, confirmedNew: true }, { token: tB });
  await call("POST", `/front-office/leads/${lead.body?.id}/engage`, undefined, { token: tB });
  const prospectB = sql(`select coalesce(max(id::text), '') from fo_prospect where lead_id = '${lead.body?.id ?? randomUUID()}'`);
  if (prospectB) await call("POST", `/front-office/prospects/${prospectB}/notes`, { text: `Prospect note ${MARK_B}` }, { token: tB });
  const dob = (k: string, subject: string, actor: string, years: number) => call("PUT", `/runtime/cases/${k}/answers/${subject}/person.date_of_birth`, { value: new Date(Date.UTC(new Date().getUTCFullYear() - years, 3, 13)).toISOString().slice(0, 10), expectedId: null }, { actor });
  const sA = (await call("POST", `/runtime/cases/${kA.id}/people`, { role: "spouse_or_partner", displayName: `Sample A ${run} Partner` }, { actor: "user-O" })).body?.subject_id as string;
  await dob(kB.id, pB, "user-S", 41); await dob(kB.id, sB, "user-S", 39); await dob(kA.id, pA, "user-O", 37); await dob(kA.id, sA, "user-O", 36);
  const linkB = await call("POST", `/runtime/cases/${kB.id}/people/${sB}/link`, { address: `b.${run}@pipe9-b.example.org` }, { actor: "user-Q" });
  ok("setup: firm B's rows are written by firm B (a second person, two notes, a lead, its prospect, a link)", !!sB && notes.every((n) => n.status === 201) && lead.status === 201 && !!prospectB && linkB.status < 300,
    { sB, notes: notes.map((n) => n.status), lead: [lead.status, lead.body?.detail], prospectB, link: [linkB.status, linkB.body?.detail] });
  // Firm A's client link session (csw3 W1's way: the link mail, the code, consent).
  const addrA = `a.${run}@pipe9-a.example.org`;
  const sentA = await call("POST", `/runtime/cases/${kA.id}/people/${sA}/link`, { address: addrA }, { actor: "user-P" });
  await until(async () => !!tokenIn(await inbox(addrA)));
  const tl = tokenIn(await inbox(addrA));
  await call("POST", "/link/code/send", { token: tl });
  await until(async () => !!codeIn(await inbox(addrA)));
  const linkA = (await call("POST", "/link/code", { token: tl, code: codeIn(await inbox(addrA)) })).body?.session as string | undefined;
  if (linkA) await call("POST", "/link/consent", undefined, { link: linkA });
  ok("setup: firm A's client's partner signs in on their link (a link session)", !!linkA, { sent: [sentA.status, sentA.body?.detail], token: !!tl });

  // ---- firm B's id set: every row of B in every table with a firm_id, read as the owner, plus B's firm id
  const tables = sql(`select c.table_name from information_schema.columns c where c.table_schema = 'public' and c.column_name = 'firm_id' and c.data_type = 'uuid'
    and exists (select 1 from information_schema.columns d where d.table_schema = 'public' and d.table_name = c.table_name and d.column_name = 'id') order by 1`).split("\n").filter(Boolean);
  const ids = new Set<string>([FIRM_B]), pool = new Map<string, string>([["@firmKey", "sample-solo"], ["@subject", pB]]);
  for (const t of tables) {
    const rows = sql(`select id::text from "${t}" where firm_id = '${FIRM_B}'`).split("\n").filter(Boolean);
    for (const r of rows) ids.add(r.toLowerCase());
    if (rows[0]) { pool.set(t, rows[0]); const tail = t.replace(/^(fo|platform|case|money)_/, ""); pool.set(tail, rows[0]); pool.set(`*${t.split("_").pop()}`, rows[0]); }
  }
  for (const s of [kB.id, pB, sB]) if (s) ids.add(String(s).toLowerCase());
  pool.set("case", kB.id); pool.set("client", sql(`select client_id from runtime_case where id = '${kB.id}'`)); pool.set("person", pB); pool.set("lead", lead.body?.id ?? ""); pool.set("prospect", prospectB);
  const aIds = new Set(sql(`select id::text from runtime_case where firm_id = '${FIRM_A}'`).split("\n").filter(Boolean));
  for (const a of aIds) ok("setup: firm A's rows are never in firm B's id set", !ids.has(a), a);
  ok(`setup: firm B's id set holds its rows (${ids.size} ids across ${tables.length} firm tables)`, ids.size >= 10 && ids.has(kB.id.toLowerCase()), ids.size);

  // ---- X1: every firm-scoped GET as firm A's callers, parameters filled with B's ids
  const all = routes(join(STUDIO, "api", "src")).filter((r) => r.verb === "GET");
  const walked = all.filter((r) => !exempt(r.path)), skipped = all.length - walked.length;
  const callers: [string, Who, (p: string) => boolean][] = [
    ["firm A's staff token", { token: tA }, (p) => !/^\/api\/link(\/|$)/.test(p)],
    ["firm A's officer (x-actor user-O)", { actor: "user-O" }, (p) => !/^\/api\/(platform|front-office|link)(\/|$)/.test(p)],
    ["firm A's client (x-actor user-P)", { actor: "user-P" }, (p) => !/^\/api\/(platform|front-office|link)(\/|$)/.test(p)],
    ["firm A's client link session", { link: linkA }, (p) => /^\/api\/link(\/|$)/.test(p)],
  ];
  const found: string[] = [], counts = new Map<string, number>();
  let calls = 0;
  for (const r of walked) {
    const urls = [...new Set([fill(r.path, pool, kB.id), r.path.replace(/:[A-Za-z0-9_]+\??/g, kB.id)])].map((u) => u.replace(/^\/api/, "").replace(/\*/g, "x"));
    for (const [name, who, applies] of callers) {
      if (!applies(r.path) || (!who.token && !who.actor && !who.link)) continue;
      for (const u of urls) {
        const res = await call("GET", u, undefined, who); calls++;
        const k = `${name} ${res.status >= 200 && res.status < 300 ? "2xx" : res.status}`; counts.set(k, (counts.get(k) ?? 0) + 1);
        if (process.env.PIPE9_VERBOSE) console.log(`${name} ${res.status} GET ${u} ${res.status >= 400 ? String(res.body?.code ?? res.body?.title ?? "").slice(0, 40) : ""}`);
        const l = leaks(res.text, ids, [MARK_B]);
        if (l.length) found.push(`${name}: GET ${u} answered ${res.status} with firm B's ${l.slice(0, 3).join(", ")} (${r.file}:${r.line})`);
      }
    }
  }
  console.log(`walked ${walked.length} GET routes (${skipped} exempt), ${calls} calls; answers: ${[...counts].sort().map(([k, n]) => `${k} ×${n}`).join(", ")}`);
  ok("X1 fail: no answer to firm A's staff, simulated officer and client, or client link ever carries a firm B id or marker, on any firm-scoped GET route", found.length === 0 && calls > walked.length, found.slice(0, 20));

  // ---- X2: the probe can see: firm B's own staff meets its ids; firm A reads its own case
  let seen = 0;
  for (const r of walked.filter((x) => !/^\/api\/link(\/|$)/.test(x.path))) {
    for (const who of [{ token: tB }, { actor: "user-S" }] as Who[]) {
      const res = await call("GET", fill(r.path, pool, kB.id).replace(/^\/api/, "").replace(/\*/g, "x"), undefined, who);
      if (res.status >= 200 && res.status < 300 && leaks(res.text, ids, [MARK_B]).length) { seen++; break; }
    }
  }
  ok(`X2 pass: the same walk as firm B's own staff meets firm B's ids on ${seen} routes (at least 15: the probe sees a leak when there is one)`, seen >= 15, seen);
  const own = await call("GET", `/runtime/cases/${kA.id}`, undefined, { actor: "user-O" }), cross = await call("GET", `/runtime/cases/${kB.id}`, undefined, { actor: "user-O" });
  ok("X2 pass/fail: firm A's officer reads A's case (200), and B's case is 404", own.status === 200 && cross.status === 404, [own.status, cross.status]);

  // ---- X3: API keys
  const keys = apiKeyCredentials();
  ok("X3: no firm API key credential exists yet (row X-5); one that appears fails here until this suite walks it", keys.length === 0, keys);
  return fail;
}

if (process.argv[2] === "--self-test") process.exit(selfTest());
const st = selfTest();
const failed = st ? 1 : await main();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(failed || st ? 1 : 0);
