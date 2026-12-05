// qa probe, R1.87 ("Every read of a firm's data by our staff writes who, when and why; the firm sees those lines; nobody
// can remove one"), after #3209 (AUD-3 part 1) merged. Written by qa 6 (24 Nov) to re-score the row on main: it walks
// the part that is on main, as a person would, through the API (no console page reads a firm's trail for our staff yet),
// and names the parts that are not (AUD-3 parts 2-3: our access report and our audit search; AUD-3b: support sessions).
//   P1 our Platform Owner opens firm A's health in our console (GET /api/system/firms/:id, @ReadsFirm): one OUR_STAFF
//      line lands on firm A's own trail, naming our staff member (ourstaff:<id>), and none on firm B's.
//   P2 firm A's Owner sees that line in the firm's Activity log with the "ExpatReady staff access" filter
//      (GET /api/platform/audit?ours=1, AUD-4s, R1.88); firm B's Owner sees no line of it.
//   P3 nobody can remove one: the database refuses a delete or change of the line from any user (trigger, AUD-1a).
//   P4 our firms list (@ReadsAcrossFirms) writes one cross_tenant.access line and nothing on any firm's trail.
//   P5 our side's access report GET /api/system/firms/:id/access-report and its CSV (AUD-3 part 2, #3491), our audit
//      search GET /api/system/audit (AUD-3 part 3, #3657).
//   P6 our staff's read of a breach naming firm A writes an OUR_STAFF line on firm A's trail (#3660, P-834).
//   P7 the "why" (the tech lead's ruling on #3675, 25 Nov; QA-776): a support session into firm A starts with a reason
//      (POST /api/system/firms/:id/support-sessions, AUD-3b part 1, #3675) and a read made inside it (X-Support-Session)
//      writes a line carrying the session id and that reason; firm A's Owner sees it.
// qa 11 (30 Nov): re-runnable on the same copy (P1 counts only the lines its own read wrote); labels aligned to main.
// Run from prototype/:
//   zsh studio/tools/isolated.sh r187 4478 start --ttl 30 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh r187 4478 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/probe_r187_firm_sees_our_read.ts r187 4478
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";

const [NAME, PORT] = [process.argv[2] ?? "r187", Number(process.argv[3] ?? 4478)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the journeys do
type Ans = { status: number; body: any };
const j = async (method: string, path: string, body?: unknown, token?: string, extra: Record<string, string> = {}): Promise<Ans> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
const refused = (q: string) => { try { rawSql(q); return false; } catch { return true; } };

try {
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const emailOf = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
  const firmSignIn = async (firmKey: string, email: string) => {
    const r = await j("POST", "/api/platform/session/local", { firmKey, email, secondStep: true });
    if (!r.body?.token) { console.error(`STOP  local sign-in refused for ${email} (PLATFORM_IDENTITY=local): ${r.body?.detail}`); process.exit(2); }
    return r.body.token as string;
  };
  // Our Platform Owner (stand-in, SQL, as j_93 and j_86: PF-4s part 1 has no invite).
  const ourEmail = `ops.${run}@expatready.example.com`;
  const ourId = sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${ourEmail}', 'Platform Owner ${run} (Sample)') returning id)
    insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from s returning staff_id`);
  const our = await j("POST", "/api/system/session/local", { email: ourEmail, secondStep: true });
  const ourTok = String(our.body?.token ?? "");
  ok("R1.87 setup: two Sample firms; our Platform Owner signs in to our console (system session)", !!A && !!B && fo.failed.length === 0 && !!ourTok, { status: our.status });

  // P1: our staff open firm A's health
  const count = (firm: string) => Number(sql(`select count(*) from audit_event where firm_id = '${firm}' and actor_type::text = 'OUR_STAFF'`));
  const a0 = count(A), b0 = count(B);
  const t0 = sql(`select clock_timestamp()::text`);
  const read = await j("GET", `/api/system/firms/${A}`, undefined, ourTok);
  const a1 = count(A), b1 = count(B);
  const line = sql(`select coalesce((select id::text || '|' || action || '|' || coalesce(actor, '') || '|' || coalesce(correlation_id::text, '') from audit_event where firm_id = '${A}' and actor_type::text = 'OUR_STAFF' and action = 'platform.system.firm_read' order by at desc limit 1), '')`);
  // Two lines, one correlation id: PF-12's bypass use (platform.bypass, "the bypass role is audited", row 87) and
  // AUD-3's platform.system.firm_read (the read itself); nothing on firm B's trail.
  const kinds = sql(`select string_agg(action, ',' order by action) from audit_event where firm_id = '${A}' and actor_type::text = 'OUR_STAFF' and at >= '${t0}'`);
  const oneCorr = sql(`select count(distinct correlation_id) from audit_event where firm_id = '${A}' and actor_type::text = 'OUR_STAFF' and at >= '${t0}'`) === "1";
  ok("R1.87 P1 (AUD-3 part 1, #3209, and PF-12's audited bypass, on main): our Platform Owner opens firm A's health (200); one platform.system.firm_read line and its platform.bypass line land on firm A's own trail under one correlation id, naming our staff member (ourstaff:<id>); none on firm B's",
    read.status === 200 && a1 === a0 + 2 && kinds === "platform.bypass,platform.system.firm_read" && oneCorr && b1 === b0 && line.includes(ourId), { read: read.status, a: [a0, a1], b: [b0, b1], kinds, line });
  console.log(`      the line: ${line}`);

  // P2: the firm sees the line; the other firm does not
  const tA = await firmSignIn("sample-firm", emailOf("user-R")), tB = await firmSignIn("sample-solo", emailOf("user-S"));
  const day = new Date(), from = new Date(day.getTime() - 3_600_000).toISOString(), to = new Date(day.getTime() + 3_600_000).toISOString();
  const lineId = line.split("|")[0];
  const seenA = await j("GET", `/api/platform/audit?ours=1&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, undefined, tA);
  const seenB = await j("GET", `/api/platform/audit?ours=1&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, undefined, tB);
  const txtA = JSON.stringify(seenA.body ?? ""), txtB = JSON.stringify(seenB.body ?? "");
  ok("R1.87 P2 (AUD-4s on main): firm A's Owner sees that line in the firm's Activity log under \"ExpatReady staff access\" (ours=1), naming ExpatReady staff; firm B's Owner does not see it",
    seenA.status === 200 && !!lineId && txtA.includes(lineId) && seenB.status === 200 && !txtB.includes(lineId), { a: seenA.status, b: seenB.status, aHas: txtA.includes(lineId), bHas: txtB.includes(lineId) });
  console.log(`      firm A's view of it: ${txtA.slice(Math.max(0, txtA.indexOf(lineId) - 40), txtA.indexOf(lineId) + 400)}`);
  // "why": by the tech lead's ruling (#3675, 25 Nov) the reason of a read comes from the support session it is made in (P7);
  // a read outside a session carries who and when only.

  // P3: nobody can remove one (the app's own database user)
  ok("R1.87 P3 (AUD-1a, on main): the line cannot be deleted or changed: the test's database user (xr_studio) is refused, by the aud_event_no_change trigger, which refuses any user",
    refused(`delete from audit_event where id = '${lineId}'`) && refused(`update audit_event set action = 'x' where id = '${lineId}'`) && count(A) === a1);

  // P4: across firms
  const x0 = Number(sql(`select count(*) from audit_event where action = 'cross_tenant.access'`)), all0 = Number(sql(`select count(*) from audit_event where actor_type::text = 'OUR_STAFF' and firm_id is not null`));
  const list = await j("GET", "/api/system/firms", undefined, ourTok);
  const x1 = Number(sql(`select count(*) from audit_event where action = 'cross_tenant.access'`)), all1 = Number(sql(`select count(*) from audit_event where actor_type::text = 'OUR_STAFF' and firm_id is not null`));
  ok("R1.87 P4 (AUD-3 part 1, #3209): our firms list (200) writes one cross_tenant.access line and nothing on any firm's trail", list.status === 200 && x1 === x0 + 1 && all1 === all0, { list: list.status, x: [x0, x1], firmLines: [all0, all1] });

  // P6 (moved here from j_86 W10 by the tech lead, #3533, after #3538's question 2): our staff's read of a breach on our
  // register (PF-21c, on main) that names firm A is a read of firm A's data, so it writes one OUR_STAFF line on firm A's
  // own trail (AUD-3). On main the read answers 200 and writes a platform-trail cross_tenant.access line only.
  const rec = { reason: "Sample: recording the incident (R1.87 probe)", discoveredAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
    description: `Sample: a storage bucket's files were readable by link for two hours (R1.87 ${run}).`, affectedFirms: [A], dataCategories: ["contact_details"] };
  const breach = await j("POST", "/api/system/register/breaches", rec, ourTok, { "idempotency-key": `r187-${run}` });
  const breachId = typeof breach.body === "object" ? breach.body?.id : undefined;
  const p6a = count(A);
  const breachRead = breachId ? await j("GET", `/api/system/register/breaches/${breachId}`, undefined, ourTok) : { status: 0, body: null };
  ok("R1.87 P6 (#3660, P-834; from j_86 W10): our staff's read of a breach that names firm A (200) writes one OUR_STAFF line on firm A's own trail",
    breach.status === 201 && breachRead.status === 200 && count(A) === p6a + 1, { recorded: breach.status, read: breachRead.status, firmA: [p6a, count(A)] });

  // P5 AUD-3 part 2 (#3491, aligned by qa 10 on its head 36a32698a): our side's per-firm access report
  // (SA-11-31 "strictly firm-scoped; CSV"). Firm B gets a read of its own first, so "strictly firm A" is counted.
  const readB = await j("GET", `/api/system/firms/${B}`, undefined, ourTok);
  const lineB = sql(`select coalesce((select id::text from audit_event where firm_id = '${B}' and actor_type::text = 'OUR_STAFF' and action = 'platform.system.firm_read' order by at desc limit 1), '')`);
  const reads0 = Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'platform.system.firm_read'`));
  const rep = await j("GET", `/api/system/firms/${A}/access-report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, undefined, ourTok);
  const reads1 = Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'platform.system.firm_read'`));
  // Every page of the report (50 lines a page, keyset cursor `next`), so a line is never missed past page 1 (reviewer m2, #3533).
  const repIds: string[] = Array.isArray(rep.body?.lines) ? rep.body.lines.map((l: { id: string }) => l.id) : [];
  for (let next = rep.body?.next, n = 0; next && n < 20; n++) {
    const more = await j("GET", `/api/system/firms/${A}/access-report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&cursor=${encodeURIComponent(next)}`, undefined, ourTok);
    repIds.push(...(Array.isArray(more.body?.lines) ? more.body.lines.map((l: { id: string }) => l.id) : [])); next = more.body?.next;
  }
  ok("R1.87 P5 (AUD-3 part 2, #3491): our side's access report for firm A answers (200) with firm A's OUR_STAFF lines (P1's read among them), never firm B's read, and the report's own read writes one more line on firm A's trail",
    rep.status === 200 && repIds.includes(lineId) && readB.status === 200 && !!lineB && !repIds.includes(lineB) && reads1 === reads0 + 1, { status: rep.status, n: repIds.length, hasA: repIds.includes(lineId), hasB: repIds.includes(lineB), reads: [reads0, reads1] });
  const exp0 = Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'audit.exported'`));
  const csvR = await fetch(`${BASE}/api/system/firms/${A}/access-report/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { headers: { authorization: `Bearer ${ourTok}` } });
  const csv = await csvR.text();
  const exp1 = Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'audit.exported'`));
  ok("R1.87 P5 (AUD-3 part 2, #3491, the CSV): the export downloads as CSV with P1's line and not firm B's, and writes one audit.exported line on firm A's trail (SA-11-9)",
    csvR.status === 200 && /text\/csv/.test(csvR.headers.get("content-type") ?? "") && csv.includes(lineId) && !csv.includes(lineB) && exp1 === exp0 + 1, { status: csvR.status, type: csvR.headers.get("content-type"), hasA: csv.includes(lineId), exported: [exp0, exp1] });
  const repFirm = await j("GET", `/api/system/firms/${A}/access-report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, undefined, tA);
  ok("R1.87 P5 fail (AUD-3 part 2): firm A's own Owner (a firm session, not ours) cannot open our side's report (401 or 403)", repFirm.status === 401 || repFirm.status === 403, { status: repFirm.status });
  const search = await j("GET", `/api/system/audit?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, undefined, ourTok);
  ok("R1.87 P5 (AUD-3 part 3, #3657): our audit search answers (200)", search.status === 200, { status: search.status });
  // P7: the "why" (AUD-3b part 1, #3675; the tech lead's ruling on #3675). A fresh sign-in first: the start asks one in
  // the last 5 minutes (reviewer minor on #4431: a slow run must not fail falsely).
  const our7 = await j("POST", "/api/system/session/local", { email: ourEmail, secondStep: true });
  const ourTok7 = String(our7.body?.token ?? ourTok);
  const REASON = `Sample: ticket 42, the firm cannot see its invoices (R1.87 ${run})`;
  const sess = await j("POST", `/api/system/firms/${A}/support-sessions`, { reason: REASON }, ourTok7);
  const S = typeof sess.body === "object" ? String(sess.body?.id ?? "") : "";
  ok("R1.87 P7 (AUD-3b part 1, #3675): our Platform Owner starts a support session into firm A with a reason (201, READ)", sess.status === 201 && !!S && sess.body?.mode === "READ", { status: sess.status, mode: sess.body?.mode });
  const t7 = sql(`select clock_timestamp()::text`);
  const inSess = S ? await j("GET", `/api/system/firms/${A}`, undefined, ourTok7, { "x-support-session": S }) : { status: 0, body: null };
  const why = sql(`select coalesce((select id::text || '|' || coalesce(support_session_id::text, 'none') || '|' || coalesce(detail->>'supportReason', 'none') || '|' || coalesce(actor, '') from audit_event where firm_id = '${A}' and action = 'platform.system.firm_read' and at >= '${t7}' order by at desc limit 1), '')`);
  const [whyId, whySess, whyReason, whyActor] = why.split("|");
  ok("R1.87 P7 (\"who, when and why\"; QA-776 as ruled): a read of firm A inside the session (200) writes a line on firm A's trail naming our staff member (who), carrying the session id and its reason (why)",
    inSess.status === 200 && whySess === S && whyReason === REASON && (whyActor ?? "").includes(ourId), { read: inSess.status, why: why.slice(0, 300) });
  const seenWhy = await j("GET", `/api/platform/audit?ours=1&from=${encodeURIComponent(from)}&to=${encodeURIComponent(new Date(Date.now() + 3_600_000).toISOString())}`, undefined, tA);
  const txtWhy = JSON.stringify(seenWhy.body ?? "");
  ok("R1.87 P7 (AUD-4s): firm A's Owner sees that in-session line under \"ExpatReady staff access\"", seenWhy.status === 200 && !!whyId && txtWhy.includes(whyId), { status: seenWhy.status, has: !!whyId && txtWhy.includes(whyId) });
  console.log(`      firm A's view of the in-session line: ${whyId ? txtWhy.slice(Math.max(0, txtWhy.indexOf(whyId) - 40), txtWhy.indexOf(whyId) + 400) : "(none)"}`);
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
