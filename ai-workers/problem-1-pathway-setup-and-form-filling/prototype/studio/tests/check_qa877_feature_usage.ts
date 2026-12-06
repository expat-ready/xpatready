// QA-877 (R1.118; PF-118 part 2; SA-9-8, SA-9-9a, SA-9-23): each plan-gated feature's entry point records one usage line
// through FeatureUsage.used, and a demo firm's use adds nothing to any Usage number (its events are kept; SA-9-23). Plan-gated on main = the entry points that check the
// firm's plan through EntitlementPort: inviting staff (seats; the single and the batch invite), opening a case (active
// cases) and a file stored through the upload rail (storage; the nightly "documents uploaded" count's own rows, plat_file).
// Everything goes through the isolated copy's own server, so the start-up binding (features/platform-analytics.ts) is
// proved with the entry points. A pass and a fail each:
//   U1 one use of each feature writes its line (firm, feature, today in the business time zone); a second use the same
//      day writes no second line; a refused use (a refused invitation) writes none.
//   U2 the same firm marked Demo (Internal (Sample) plan, PF-118 part 1): each use still succeeds, its events are kept,
//      and the nightly Usage numbers (NightlyNumbers.count, the job's own query) leave the firm out (SA-9-23: the marker
//      is read at run time); the marker cleared, the next count includes the same events.
//   U3 the line holds no personal data and no money amount: its columns are firm, feature and day only.
// Sample firms, a SYNTHETIC PDF; no browser, no model call (US$0). Puts sample-firm's plan back at the end.
//   zsh studio/tools/isolated.sh qa877 4587 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa877_feature_usage.ts 4587 xr_studio_qa877
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { BUSINESS_ZONE, NightlyNumbers } from "../api/src/platform/analytics/nightly.ts";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4587), DBNAME = process.argv[3] ?? "xr_studio_qa877";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P";
const UPLOADS = "/api/platform/files/uploads";
const FEATURES = ["case_open", "document_upload", "staff_invite"] as const;

let restore = (): void => undefined;
try {
  // -------------------------------------------------------------------------------------------- setup (Sample)
  await seedSampleFirms(db);
  const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
  if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  const VV = vv();
  const FIRM = sql(`select id from platform_firm where key = 'sample-firm'`).toLowerCase();
  const SUB = sql(`select id from platform_subscription where firm_id = '${FIRM}' and status <> 'ENDED' order by created_at desc limit 1`);
  const OLD_PLAN = sql(`select plan_id from platform_subscription where id = '${SUB}'`), INTERNAL = sql(`select id from platform_plan where code = 'internal'`);
  // The check's own room: both plans take 100 people while it runs (each invitation takes a seat), put back at the end.
  const SEATS = sql(`select seats_limit from platform_plan where id = '${OLD_PLAN}'`), SEATS_INTERNAL = sql(`select seats_limit from platform_plan where id = '${INTERNAL}'`);
  sql(`update platform_plan set seats_limit = 100 where id in ('${OLD_PLAN}', '${INTERNAL}')`);
  const DEMO_BEFORE = sql(`select count(*) from platform_firm_demo where firm_id = '${FIRM}'`) !== "0";
  if (DEMO_BEFORE) { console.error("STOP  sample-firm is already marked Demo on this copy (a fresh copy has no marker)"); process.exit(2); }
  const LIMIT = sql(`select coalesce(limit_value::text, 'null') from platform_plan_limit where plan_id = '${OLD_PLAN}' and metric = 'ACTIVE_INDIVIDUAL_CASES'`);
  if (!LIMIT) { console.error("STOP  sample-firm's plan has no active individual cases limit row"); process.exit(2); }
  restore = () => { try {
    sql(`delete from platform_firm_demo where firm_id = '${FIRM}'`);   // only the check's own marker (none before, checked above)
    sql(`update platform_plan_limit set limit_value = ${LIMIT} where plan_id = '${OLD_PLAN}' and metric = 'ACTIVE_INDIVIDUAL_CASES'`); sql(`update platform_subscription set plan_id = '${OLD_PLAN}' where id = '${SUB}'`);
    sql(`update platform_plan set seats_limit = ${SEATS} where id = '${OLD_PLAN}'`); sql(`update platform_plan set seats_limit = ${SEATS_INTERNAL} where id = '${INTERNAL}'`);
  } catch { /* the copy is stopped anyway */ } };
  const signIn = async (actor: string) => {
    const email = sql(`select email from platform_staff where actor_id = '${actor}'`);
    const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
    return ((await r.json().catch(() => ({}))) as { token?: string }).token ?? "";
  };
  const tOwner = await signIn(REP), tOfficer = await signIn(OFFICER);
  if (!tOwner || !tOfficer) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  ok("QA-877 setup: the Visitor visa is released; sample-firm has a live subscription; the Internal (Sample) plan exists", !!VV && !!FIRM && !!SUB && !!INTERNAL, { VV, FIRM, SUB, INTERNAL });

  // ------------------------------------------------------------------------------------------- the three uses
  let n = 0;
  const auth = (token: string) => ({ "content-type": "application/json", authorization: `Bearer ${token}` });
  const post = async (path: string, body: unknown) => { const r = await fetch(`${BASE}/api${path}`, { method: "POST", headers: auth(tOwner), body: JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) as { invited?: unknown[] } | null }; };
  const invite = () => post("/platform/staff/invitations", { email: `qa877.person${++n}.${run}@example.com`, roles: ["CASE_OFFICER"] });
  const batch = () => post("/platform/staff/invitations/batch", { rows: [{ email: `qa877.batch${++n}.${run}@example.com`, roles: ["CASE_OFFICER"] }] });
  const openCase = (idempotencyKey?: string) => call("POST", "/runtime/cases", { combinationId: VV, reference: idempotencyKey ? `QA877-${idempotencyKey}` : `QA877-${run}-${++n}`, clientActor: CLIENT, principal: { displayName: `Sample Client QA877 ${run}` }, representative: REP, caseOfficers: [OFFICER], ...(idempotencyKey ? { idempotencyKey } : {}) }, OFFICER);
  const upload = async (caseId: string, notPdf = false) => {
    const person = (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people?.[0]?.subject as string;
    const bytes = new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", "Letter of invitation (Sample)", `QA-877 ${run} ${++n}`]));
    if (notPdf) bytes.set(new TextEncoder().encode("PLAIN TEXT"), 0);   // no PDF header: PF-F4 refuses it at the finish
    const b64 = (s: string) => Buffer.from(s).toString("base64");
    const meta = Object.entries({ door: "STAFF", caseId, subjectId: person, documentType: "letter_of_invitation", filename: "invitation.pdf", filetype: "application/pdf" }).map(([k, v]) => `${k} ${b64(v)}`).join(",");
    const tusHead = { authorization: `Bearer ${tOfficer}`, "tus-resumable": "1.0.0" };
    const c = await fetch(`${BASE}${UPLOADS}`, { method: "POST", headers: { ...tusHead, "upload-length": String(bytes.length), "upload-metadata": meta } });
    const id = (c.headers.get("location") ?? "").split("/").pop() ?? "";
    const p = c.status === 201 ? await fetch(`${BASE}${UPLOADS}/${id}`, { method: "PATCH", headers: { ...tusHead, "upload-offset": "0", "content-type": "application/offset+octet-stream" }, body: Buffer.from(bytes) }) : null;
    /** The same finish sent again (an empty PATCH at the end, then HEAD): the rail answers the same file (rule 4). */
    const again = async () => {
      const e = await fetch(`${BASE}${UPLOADS}/${id}`, { method: "PATCH", headers: { ...tusHead, "upload-offset": String(bytes.length), "content-type": "application/offset+octet-stream" }, body: Buffer.alloc(0) });
      const h = await fetch(`${BASE}${UPLOADS}/${id}`, { method: "HEAD", headers: tusHead });
      return { patch: e.status, head: h.status };
    };
    return { create: c.status, finish: p?.status ?? 0, file: p?.headers.get("upload-file-id") ?? "", again };
  };
  /** Each use once, through the server: the single invite, a case opening, an upload into that case. */
  const useEach = async () => {
    const i = await invite(), c = await openCase(), caseId = c.body?.id as string, u = caseId ? await upload(caseId) : null;
    return { invite: i.status, open: c.status, upload: u };
  };
  const lines = () => sql(`select coalesce(string_agg(feature || '@' || day::text, ',' order by feature), '') from platform_feature_usage where firm_id = '${FIRM}'`);
  const count = () => Number(sql(`select count(*) from platform_feature_usage where firm_id = '${FIRM}'`));
  const clear = () => sql(`delete from platform_feature_usage where firm_id = '${FIRM}'`);   // the check's own setup (the owner's connection; the app's role cannot delete)
  /** The nightly job's own Usage numbers for a cut-off tomorrow, so today's uses count (read only; the owner's connection). */
  const usageNumbers = async () => Object.fromEntries((await new NightlyNumbers({ db: db as never, now: () => new Date() }).count(new Date(Date.now() + 86_400_000)))
    .filter((c) => c.metric.startsWith("usage.")).map((c) => [c.metric, c.value]));
  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  // ------------------------------------------------------------------------- U1: one use of each adds its line
  clear();
  const r1 = await useEach();
  const expected = FEATURES.map((f) => `${f}@${today()}`).join(",");
  ok("QA-877 U1 pass: one invitation (201), one case opening (201) and one upload through the rail (201, 204) each add their usage line: staff_invite, case_open and document_upload, today (business time zone)",
    r1.invite === 201 && r1.open === 201 && r1.upload?.create === 201 && r1.upload?.finish === 204 && lines() === expected, { r1, lines: lines(), expected });
  const u1 = await usageNumbers();
  ok("QA-877 U1 pass: the nightly Usage numbers count the firm once for each feature (SA-9-8)", u1["usage.case_open"] === 1 && u1["usage.document_upload"] === 1 && u1["usage.staff_invite"] === 1, u1);
  const r1b = await useEach();
  ok("QA-877 U1 fail: a second use of each the same day adds no second line (one per firm, feature and day; SA-9-9a)", r1b.invite === 201 && r1b.open === 201 && r1b.upload?.finish === 204 && count() === 3 && lines() === expected, { r1b, lines: lines() });
  clear();
  const b1 = await batch();
  ok("QA-877 U1 pass: the batch invite (PF-4c, the same seat check) adds staff_invite", b1.status === 200 && (b1.body?.invited ?? []).length === 1 && lines() === `staff_invite@${today()}`, { status: b1.status, lines: lines() });
  clear();
  const refusedInvite = await post("/platform/staff/invitations", { email: "not-an-email", roles: ["CASE_OFFICER"] });
  const refusedBatch = await post("/platform/staff/invitations/batch", { rows: [{ email: "not-an-email", roles: ["CASE_OFFICER"] }] });
  ok("QA-877 U1 fail: a refused invitation (4xx) and a batch whose every row is flagged add no line", refusedInvite.status >= 400 && refusedInvite.status < 500 && refusedBatch.status === 200 && (refusedBatch.body?.invited ?? []).length === 0 && count() === 0,
    { invite: refusedInvite.status, batch: refusedBatch.status, invited: refusedBatch.body?.invited, lines: lines() });

  // Review r1 I1: the fail side of each entry point's own placement (the day's row does not exist, so ON CONFLICT cannot hide it).
  const key = `qa877-${run}-replay`, first = await openCase(key), caseId = first.body?.id as string;
  const up = await upload(caseId);
  clear();
  const replay = await openCase(key);
  ok("QA-877 U1 fail (case_open): a replayed opening (the same idempotency key) answers the same case and adds no line", replay.status < 300 && replay.body?.id === caseId && replay.body?.created !== true && count() === 0, { status: replay.status, same: replay.body?.id === caseId, created: replay.body?.created, lines: lines() });
  const again = await up.again();
  ok("QA-877 U1 fail (document_upload): the same finish sent again (empty PATCH at the end, HEAD) adds no line", up.finish === 204 && again.patch < 300 && again.head === 200 && count() === 0, { up: up.finish, again, lines: lines() });
  const refusedUpload = await upload(caseId, true);
  ok("QA-877 U1 fail (document_upload): a finish PF-F4 refuses (no PDF behind the .pdf name) stores nothing and adds no line", refusedUpload.create === 201 && refusedUpload.finish >= 400 && refusedUpload.finish < 500 && count() === 0, { refusedUpload: refusedUpload.finish, lines: lines() });
  sql(`update platform_plan_limit set limit_value = 0 where plan_id = '${OLD_PLAN}' and metric = 'ACTIVE_INDIVIDUAL_CASES'`);
  const overLimit = await openCase();
  sql(`update platform_plan_limit set limit_value = ${LIMIT} where plan_id = '${OLD_PLAN}' and metric = 'ACTIVE_INDIVIDUAL_CASES'`);
  ok("QA-877 U1 fail (case_open): an opening the plan refuses (409 PLAN_LIMIT_REACHED) adds no line", overLimit.status === 409 && overLimit.body?.code === "PLAN_LIMIT_REACHED" && count() === 0, { status: overLimit.status, code: overLimit.body?.code, lines: lines() });

  // ------------------------------------------------------------------------- U2: a demo firm's use adds none
  sql(`update platform_subscription set plan_id = '${INTERNAL}' where id = '${SUB}'`);
  sql(`insert into platform_firm_demo (firm_id, reason, set_by, set_at) values ('${FIRM}', 'QA-877 check (Sample)', 'ourstaff:00000000-0000-4000-8000-000000000877', now())`);
  clear();
  const r2 = await useEach(), b2 = await batch();
  const u2 = await usageNumbers();
  ok("QA-877 U2 pass: sample-firm marked Demo: an invitation, a batch invite, a case opening and an upload all succeed, and the nightly Usage numbers count none of them (SA-9-23)",
    r2.invite === 201 && r2.open === 201 && r2.upload?.finish === 204 && b2.status === 200 && Object.keys(u2).length === 0, { r2, batch: b2.status, usage: u2 });
  ok("QA-877 U2 pass: the demo firm's events are kept (firm, feature, day), so it can count again once moved out of demo", lines() === expected, lines());
  sql(`delete from platform_firm_demo where firm_id = '${FIRM}'`);
  const u3 = await usageNumbers();
  ok("QA-877 U2 fail: the marker cleared, the next count includes the same firm's uses (the marker is read at run time, SA-9-23)", u3["usage.case_open"] === 1 && u3["usage.document_upload"] === 1 && u3["usage.staff_invite"] === 1, u3);

  // ------------------------------------------------------------------------- U3: counts only
  const cols = sql(`select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_name = 'platform_feature_usage'`);
  ok("QA-877 U3 pass: a usage line is firm, feature and day only: no person, email, document, case or money column (SA-9-9a, SA-9-25)", cols === "day,feature,firm_id", cols);
  ok("QA-877 U3 fail: no feature code outside the three plan-gated features was written by these uses", sql(`select count(*) from platform_feature_usage where feature not in ('case_open', 'document_upload', 'staff_invite')`) === "0");
} finally {
  restore();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
