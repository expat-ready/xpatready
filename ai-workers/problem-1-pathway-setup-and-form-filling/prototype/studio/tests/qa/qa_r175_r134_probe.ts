// qa capability R1.75 (Tasks) and R1.34 (one person's data export), 2 Dec 2026: probes the merged API parts over HTTP on an
// isolated copy of the running app (its own database and port; never :4400), as a person's browser would call them. Neither
// row has a screen on main (PF-29f, PF-26s not merged), so this is the "underneath" half only: wrong input, non-English,
// very long, duplicate (Idempotency-Key, two at once), stale version, wrong role, no sign-in, and the export's audit line
// with who and why. Sample people only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa_p175 4472 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_p175 4472 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/qa_r175_r134_probe.ts qa_p175 4472
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { client, recorder } from "../runtime/api.ts";

const [NAME_ARG, PORT] = [process.argv[2] ?? "qa_p175", Number(process.argv[3] ?? 4472)];
const DBNAME = `xr_studio_${NAME_ARG}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string; headers: Headers; bytes: Buffer };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely
const api = async (t: string | null, method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  const bytes = Buffer.from(await r.arrayBuffer()), text = bytes.toString("utf8"); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text, headers: r.headers, bytes };
};
const signIn = async (actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId}: ${r.text.slice(0, 300)}`); process.exit(2);
};
const problem = (a: Ans) => typeof a.body?.title === "string" && typeof a.body?.detail === "string" && a.body?.status === a.status;
const short = (a: Ans) => ({ s: a.status, title: a.body?.title, detail: a.body?.detail, fields: a.body?.fields });

await api(null, "GET", "/platform/me");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
const OWNER = await signIn("user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
await api(OWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "qa probe: a Billing person" });
const BILL = await signIn("user-T");
const today = new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------------------------------------- R1.75 Tasks (API)
const unauth = await api(null, "GET", "/platform/tasks/mine");
ok("R1.75 P1 fail: My Tasks without signing in is 401", unauth.status === 401, unauth.status);
const fa = { host: { type: "firm" } };
const empty = await api(OWNER, "POST", "/platform/tasks", { ...fa, title: "   " });
ok("R1.75 P2 fail: a blank title is refused on the title field, in words (Problem Details)", empty.status === 422 && !!empty.body?.fields?.title && problem(empty), short(empty));
const long = await api(OWNER, "POST", "/platform/tasks", { ...fa, title: "x".repeat(201) });
ok("R1.75 P2 fail: a 201-character title is refused on the title field", long.status === 422 && !!long.body?.fields?.title, short(long));
const badDate = await api(OWNER, "POST", "/platform/tasks", { ...fa, title: "Sample", due: { date: "2026-02-30" } });
ok("R1.75 P2 fail: 30 February is refused on the date", badDate.status === 422 && JSON.stringify(badDate.body?.fields ?? {}).includes("date"), short(badDate));
const fa2 = `پیگیری مدارک ${run} — 書類`;
const mine0 = await api(OWNER, "POST", "/platform/tasks", { ...fa, title: fa2, due: { date: today }, assigneeStaffId: staffOf("user-R") });
ok("R1.75 P3 pass: a Persian/Japanese title is kept exactly as typed", mine0.status === 201 && mine0.body?.title === fa2, short(mine0));
const list = await api(OWNER, "GET", "/platform/tasks/mine");
const items = (list.body?.items ?? list.body ?? []) as any[];   // eslint-disable-line @typescript-eslint/no-explicit-any
ok("R1.75 P3 pass: it is on My Tasks", list.status === 200 && JSON.stringify(list.body).includes(fa2), { s: list.status, n: Array.isArray(items) ? items.length : "?" });
const key = `qa-${run}-k1`, body1 = { ...fa, title: `Unassigned ${run}` };
const [d1, d2] = await Promise.all([api(OWNER, "POST", "/platform/tasks", body1, { "Idempotency-Key": key }), api(OWNER, "POST", "/platform/tasks", body1, { "Idempotency-Key": key })]);
const n = sql(`select count(*) from plat_task where firm_id = '${A}' and title = 'Unassigned ${run}'`);
ok("R1.75 P4 pass (double click): the same Idempotency-Key twice at once stores one task", n === "1" && [d1.status, d2.status].every((s) => s === 200 || s === 201), { statuses: [d1.status, d2.status], rows: n, sameId: d1.body?.id === d2.body?.id });
const reuse = await api(OWNER, "POST", "/platform/tasks", { ...fa, title: "Other" }, { "Idempotency-Key": key });
ok("R1.75 P4 fail: the same key for a different task is refused in words", reuse.status === 422 && problem(reuse), short(reuse));
const un = await api(OWNER, "GET", "/platform/tasks/unassigned");
ok("R1.75 P5 pass: the task with no owner is on Unassigned", un.status === 200 && JSON.stringify(un.body).includes(`Unassigned ${run}`), un.status);
const tid = d1.body?.id as string, v = d1.body?.version as number;
const [t1, t2] = await Promise.all([api(OWNER, "POST", `/platform/tasks/${tid}/take`, { version: v }), api(OWNER, "POST", `/platform/tasks/${tid}/take`, { version: v })]);
const takes = sql(`select count(*) from audit_event where firm_id = '${A}' and summary = 'Task taken' and detail::text ilike '%${tid}%'`);
ok("R1.75 P6 pass (two tabs, same person): taking it twice at once is 200 twice (by design, #3635 round-6 nit 2) and one Task taken line", t1.status === 200 && t2.status === 200 && takes === "1", { a: t1.status, b: t2.status, takes });
const OFFICER = await signIn("user-O");
const t3 = await api(OFFICER, "POST", `/platform/tasks/${tid}/take`, { version: v });
ok("R1.75 P6 fail (someone else): a second person taking it is refused (409 who has it, or 403), never 200", t3.status === 409 || t3.status === 403, short(t3));
const stale = await api(OWNER, "POST", `/platform/tasks/${tid}/complete`, { version: v });
ok("R1.75 P7 fail: completing on a stale version is 409 with a plain detail", stale.status === 409 && problem(stale), short(stale));
const billMine = await api(BILL, "GET", "/platform/tasks/mine");
ok("R1.75 P8 (wrong role): a Billing person's My Tasks answers 200 or 403, never 500, and never the Owner's task", billMine.status !== 500 && !JSON.stringify(billMine.body ?? "").includes(fa2), short(billMine));
const audit = sql(`select count(*) from audit_event where firm_id = '${A}' and summary ilike '%task%'`);
ok("R1.75 P9 (underneath): task changes write audit lines", Number(audit) > 0, audit);

// ---------------------------------------------------------------------------------------------- R1.34 one person's export (API)
const P = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Qa${run}', 'Sample', 'qa.${run}@example.org', 'seed:qa', now()) returning id`);
const base = `/front-office/people/${P}/exports`;
// Found 2 Dec: the running app closes every export route with 503 NOT_AVAILABLE_YET while any of REQUIRED_MODULES has not
// registered (service.ts:58, :134; on main: front-office.person, front-office.sales, platform.messages registered;
// front-office.services, case-side (CS-X1) and client-money not). So a person can export nothing yet, by design. These
// lines prove the gate holds and leaks nothing; the build itself is proven by the builders' packs on in-process apps.
const allowed = await api(OWNER, "GET", `${base}/allowed`);
ok("R1.34 E1 (gate, by design): the Owner is told 'Not available yet' in plain words (503 NOT_AVAILABLE_YET), not offered the export", allowed.status === 503 && allowed.body?.code === "NOT_AVAILABLE_YET" && problem(allowed), short(allowed));
const billA = await api(BILL, "GET", `${base}/allowed`), billP = await api(BILL, "POST", base, { reason: "Asked by the client" });
ok("R1.34 E2 fail (others refused): a Billing person is 403 on allowed and request, before the gate", billA.status === 403 && billP.status === 403 && problem(billP), { a: billA.status, p: short(billP) });
const why = `Client asked by email — 依頼 ${run}`;
const [r1, r2] = await Promise.all([api(OWNER, "POST", base, { reason: why }), api(OWNER, "POST", base, { reason: why })]);
const ghost = await api(OWNER, "POST", `/front-office/people/00000000-0000-4000-8000-000000000000/exports`, { reason: "x" });
ok("R1.34 E3 (gate): a request (twice at once) and an unknown person's request are all 503, never 500", [r1.status, r2.status, ghost.status].every((x) => x === 503), [r1.status, r2.status, ghost.status]);
const rows = sql(`select count(*) from platform_person_export where firm_id = '${A}'`);
const logged = sql(`select count(*) from audit_event where firm_id = '${A}' and summary ilike '%data export%'`);
ok("R1.34 E4 (underneath): while closed nothing is stored or logged (no export row, no audit line)", rows === "0" && logged === "0", { rows, logged });
const dl = await api(OWNER, "GET", `${base}/00000000-0000-4000-8000-000000000001/download`);
ok("R1.34 E5 (gate): a made-up download address gives no file", dl.status >= 400 && dl.status !== 500 && !dl.headers.get("x-export-sha256"), dl.status);
process.exitCode = summary() ? 1 : 0;
