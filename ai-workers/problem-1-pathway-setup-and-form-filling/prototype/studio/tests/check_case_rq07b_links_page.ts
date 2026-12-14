// RQ-07 part 2 (BACKLOG RQ-07-P2, R1.3; AG-7-53 r2-r6, AG-7-1 r9(b), P-492 (2)): the API under the case page's links and
// "New case from this case" (POST /api/runtime/clients/:id/cases with `linkFrom`, open-for-client.ts; case-links.ts
// mayLinkFrom and linkOpening). On an isolated copy (its own database and port, never :4400), the database read underneath.
// The Done when's API lines, each a pass and a fail:
//   D1 two Sample cases linked as re-application of (the second opened from the first) → the list route names the other's
//      number and the kind from both cases (pass); a user who may open only one of them sees the other's number with no
//      id and no client name in the answer, and the case they may not open is 404 (fail of the access check).
//   D2 an ended link stays in the list as ENDED with its date (the badge's ACTIVE list no longer has it); a user without
//      agent/case:edit gets 403 from the end route and nothing changes.
//   D3 create with linkFrom → one new case for the same client, one ACTIVE link from the new case to the source, one
//      `case.opened` line (and event) and one `case.link.created` line (pass); a retry with the same key opens and links
//      nothing again.
//   D4 linkFrom naming another firm's case → 404 and no case row; kind WORKER_PERMIT → 400 and no case; a user with
//      agent/case:create but not agent/case:edit → 403 and no case (fail checks).
//   D5 the link step made to throw (a trigger on case_link, this copy only) → the whole opening rolls back: no case, no
//      link, no case.opened line. Mutation: open the case and write the link in two transactions → this line fails.
// A role on this copy only (BILLING_FINANCE: agent/case:view.own and agent/case:create added, view.all taken away; put back
// at the end) stands for "a user who may open one case" and "create but not edit": the seeded roles hold both or neither.
// Sample rows only; US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh rt_rq07b 4741 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx studio/tests/check_case_rq07b_links_page.ts 4741 xr_studio_rt_rq07b
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4741), process.argv[3] ?? "xr_studio_rt_rq07b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const POLL = Number(process.env.PROSPECT_WON_POLL_MS) || 500;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv();
const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}'`)
  || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${VV}', 900, 'seed:rq07b') returning id`);
ok("RQ-07-P2 setup: both Sample firms, their front office, a released Visitor visa and a service on it are on the copy", !!A && !!B && fo.failed.length === 0 && !!VV && !!service, fo.failed);
const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`);
  if (typeof putBack === "function") putBack();   // the stand-in role's keys, as they were
  process.exit(2);
};
// The stand-in role, on this copy only (put back in `finally`).
const ROLE = "BILLING_FINANCE";
const roleKeys = () => sql(`select string_agg(permission_key, ',' order by permission_key) from platform_role_permission where role = '${ROLE}'`);
const keysBefore = roleKeys();
const putBack = () => sql(`delete from platform_role_permission where role = '${ROLE}'; insert into platform_role_permission (role, permission_key) select '${ROLE}', unnest(string_to_array('${keysBefore}', ','))`);
sql(`delete from platform_role_permission where role = '${ROLE}' and permission_key = 'agent/case:view.all';
  insert into platform_role_permission (role, permission_key) values ('${ROLE}', 'agent/case:view.own'), ('${ROLE}', 'agent/case:create') on conflict do nothing`);
const limitedStaff = await db.platformStaff.create({ data: { firmId: A, actorId: `rq07b-limited-${run}`, email: `rq07b-limited-${run}@sample.invalid`, displayName: "Sample limited" } });
await db.platformRoleGrant.create({ data: { firmId: A, staffId: limitedStaff.id, role: ROLE as never, grantedBy: "seed:rq07b" } });
const TA = await signIn("sample-firm", "user-R"), TB = await signIn("sample-solo", "user-S"), TL = await signIn("sample-firm", limitedStaff.actorId!);
let n = 0;
/** A won client of firm A, as RQ-03's check makes one: engaged, conflict-checked, converted; its first case from the offer. */
const wonClient = async (given: string) => {
  const email = `rq07b.${++n}.${run}@example.org`;
  const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}', 'Sample', '${email}', 'seed:rq07b', now()) returning id`);
  const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${p}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:rq07b', now()) returning id`);
  const prospectId = (await api(TA, "POST", `/front-office/leads/${lead}/engage`)).body?.id as string;
  const cc = await api(TA, "POST", "/front-office/conflict-checks", { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
  const cv = await api(TA, "POST", `/front-office/prospects/${prospectId}/convert`, {});
  if (cc.status !== 201 || cv.status !== 200) throw new Error(`win ${given}: ${cc.status} ${cv.status} ${cv.text.slice(0, 200)}`);
  const until = Date.now() + 40 * POLL;
  for (;;) {
    const c = sql(`select id from case_client where prospect_id = '${prospectId}'`);
    if (c) {
      const first = await api(TA, "POST", `/runtime/clients/${c}/open-case`, { clientActor: "user-P" });
      if (first.status !== 201) throw new Error(`first case for ${given}: ${first.status} ${first.text.slice(0, 200)}`);
      return { id: c, person: p, caseId: String(first.body.id), caseNumber: String(first.body.case_number) };
    }
    if (Date.now() > until) throw new Error(`no client for ${given}`);
    await new Promise((res) => setTimeout(res, 100));
  }
};
const casesOf = (clientId: string) => Number(sql(`select count(*) from runtime_case where client_id = '${clientId}'`));
const allCases = () => Number(sql(`select count(*) from runtime_case`));
const allLinks = () => Number(sql(`select count(*) from case_link`));
const body = (extra: Record<string, unknown> = {}) => ({ combinationId: VV, clientActor: "user-P", idempotencyKey: randomUUID(), ...extra });
const newCase = (t: string | null, clientId: string, b: unknown) => api(t, "POST", `/runtime/clients/${clientId}/cases`, b);
const links = (t: string, caseId: string) => api(t, "GET", `/runtime/cases/${caseId}/links`);

try {
  // ---------------------------------------------------------------------------------------------- D3 and D1
  const rhea = await wonClient("Rhea");
  const X = rhea.caseId;
  const c0 = allCases(), l0 = allLinks();
  const key = randomUUID();
  const made = await newCase(TA, rhea.id, body({ idempotencyKey: key, linkFrom: { caseId: X, kind: "REAPPLICATION_OF" } }));
  const Y = String(made.body?.id ?? ""), yNo = String(made.body?.case_number ?? "");
  const link = sql(`select from_case_id || '|' || to_case_id || '|' || kind || '|' || status || '|' || created_by from case_link where from_case_id = '${Y}' or to_case_id = '${Y}'`);
  ok("RQ-07-P2 D3 pass: New case with linkFrom (re-application of) opens one new case for the same client and one ACTIVE link from the new case to the source, by the signed-in staff member",
    made.status === 201 && allCases() === c0 + 1 && allLinks() === l0 + 1 && sql(`select client_id from runtime_case where id = '${Y}'`) === rhea.id
    && link === `${Y}|${X}|REAPPLICATION_OF|ACTIVE|staff:${R}`, [made.status, made.text.slice(0, 300), link]);
  ok("RQ-07-P2 D3 pass: one case.opened audit line, one case.opened event and one case.link.created line on the new case, naming the source's number",
    sql(`select count(*) from audit_event where action = 'case.opened' and case_id = '${Y}'`) === "1" && sql(`select count(*) from module_event where type = 'case.opened' and subject_id = '${Y}'`) === "1"
    && sql(`select count(*) from audit_event where action = 'case.link.created' and entity = 'case' and entity_key = '${Y}'`) === "1"
    && sql(`select detail->>'toCaseNumber' from audit_event where action = 'case.link.created' and entity_key = '${Y}'`) === rhea.caseNumber
    && sql(`select count(*) from audit_event where action = 'case.link.created' and entity_key = '${X}'`) === "0");
  const again = await newCase(TA, rhea.id, body({ idempotencyKey: key, linkFrom: { caseId: X, kind: "REAPPLICATION_OF" } }));
  ok("RQ-07-P2 D3 fail: a retry with the same key answers the same case and writes no second case and no second link",
    again.status < 300 && again.body?.id === Y && allCases() === c0 + 1 && allLinks() === l0 + 1, [again.status, again.body?.code]);
  // Review r1 I-1: the same key with another link (another kind, another case, or none) is refused 409, never answered.
  const otherKind = await newCase(TA, rhea.id, body({ idempotencyKey: key, linkFrom: { caseId: X, kind: "RELATED" } }));
  const noLink = await newCase(TA, rhea.id, body({ idempotencyKey: key }));
  ok("RQ-07-P2 D3 fail (review r1 I-1): the same key with another kind, or with no link, is refused 409 (the key was used for another request); nothing written, the link stays re-application of",
    otherKind.status === 409 && noLink.status === 409 && allCases() === c0 + 1 && allLinks() === l0 + 1 && sql(`select kind from case_link where from_case_id = '${Y}'`) === "REAPPLICATION_OF",
    [otherKind.status, otherKind.body?.code, noLink.status, noLink.body?.code]);
  const fromX = await links(TA, X), fromY = await links(TA, Y);
  const lx = fromX.body?.links?.[0], ly = fromY.body?.links?.[0];
  ok("RQ-07-P2 D1 pass: the link shows from both cases, each naming the other's number and the kind (re-application of), the new case `from`, the source `to`",
    fromX.status === 200 && fromY.status === 200 && fromX.body.links.length === 1 && fromY.body.links.length === 1
    && lx.kind === "REAPPLICATION_OF" && lx.status === "ACTIVE" && lx.direction === "to" && lx.other.caseNumber === yNo && lx.other.id === Y && lx.other.canOpen === true
    && ly.kind === "REAPPLICATION_OF" && ly.direction === "from" && ly.other.caseNumber === rhea.caseNumber && ly.other.id === X, [fromX.text.slice(0, 300), fromY.text.slice(0, 300)]);
  // The limited user is on Y's team only (agent/case:view.own): Y is theirs, X is not.
  sql(`select set_config('app.firm_id', '${A}', false); insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) select gen_random_uuid(), '${A}', workspace_id, id, '${limitedStaff.id}', 'OFFICER', 'rq07b' from runtime_case where id = '${Y}'`);
  const limY = await links(TL, Y), limX = await links(TL, X);
  const lo = limY.body?.links?.[0];
  ok("RQ-07-P2 D1 fail (access): a user who may open only the new case sees the source's number with no id (canOpen false) and no client name in the answer; the source's own list is 404",
    limY.status === 200 && lo?.other?.caseNumber === rhea.caseNumber && lo?.other?.id === null && lo?.other?.canOpen === false && !/Rhea/.test(limY.text) && !limY.text.includes(X)
    && limX.status === 404 && !/Rhea/.test(limX.text), [limY.status, limY.text.slice(0, 300), limX.status]);

  const otherFirm = await links(TB, X);
  ok("RQ-07-P2 D1 fail (access): another firm's staff get 404 on the case's links, nothing of it in the answer", otherFirm.status === 404 && !otherFirm.text.includes(yNo) && !/Rhea/.test(otherFirm.text), otherFirm.status);

  // ---------------------------------------------------------------------------------------------- D2
  const rel = await newCase(TA, rhea.id, body({ linkFrom: { caseId: X, kind: "RELATED" } }));
  const Z = String(rel.body?.id ?? "");
  ok("RQ-07-P2 setup: a third case opened from the source as related (P-492 (2))", rel.status === 201 && sql(`select kind from case_link where from_case_id = '${Z}'`) === "RELATED", [rel.status, rel.text.slice(0, 200)]);
  const zLink = sql(`select id from case_link where from_case_id = '${Z}'`);
  sql(`select set_config('app.firm_id', '${A}', false); insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) select gen_random_uuid(), '${A}', workspace_id, id, '${limitedStaff.id}', 'OFFICER', 'rq07b' from runtime_case where id = '${Z}'`);
  const noEnd = await api(TL, "POST", `/runtime/cases/${Z}/links/${zLink}/end`);
  ok("RQ-07-P2 D2 fail: a user without agent/case:edit gets 403 from the end route; the link stays ACTIVE, no end line",
    noEnd.status === 403 && sql(`select status from case_link where id = '${zLink}'`) === "ACTIVE" && sql(`select count(*) from audit_event where action = 'case.link.ended' and entity_key = '${Z}'`) === "0", [noEnd.status, noEnd.text.slice(0, 200)]);
  const yLink = sql(`select id from case_link where from_case_id = '${Y}'`);
  const ended = await api(TA, "POST", `/runtime/cases/${X}/links/${yLink}/end`);
  const afterX = await links(TA, X), afterY = await links(TA, Y);
  const ex = afterX.body?.links?.find((l: { id: string }) => l.id === yLink), ey = afterY.body?.links?.find((l: { id: string }) => l.id === yLink);
  ok("RQ-07-P2 D2 pass: an ended link stays listed from both cases as ENDED with its end date (the ACTIVE ones no longer have it); the other link of the source stays ACTIVE",
    ended.status === 200 && ex?.status === "ENDED" && ey?.status === "ENDED" && !!ex?.endedAt && ey?.endedAt === ex?.endedAt
    && afterX.body.links.filter((l: { status: string }) => l.status === "ACTIVE").map((l: { other: { id: string } }) => l.other.id).join() === Z, [ended.status, afterX.text.slice(0, 400)]);

  // ---------------------------------------------------------------------------------------------- D4
  const bCase = randomUUID();
  sql(`set session_replication_role = replica; select set_config('app.firm_id', '${B}', false);
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id) select '${bCase}', workspace_id, combination_id, 'user-P', 'user-O', 'C-1999-${String(Date.now() % 100000).padStart(5, "0")}', 'sample-solo', '${B}' from runtime_case where id = '${X}'`);
  const k1 = allCases(), m1 = allLinks(), r1 = casesOf(rhea.id);
  const cross = await newCase(TA, rhea.id, body({ linkFrom: { caseId: bCase, kind: "REAPPLICATION_OF" } }));
  ok("RQ-07-P2 D4 fail: linkFrom naming another firm's case → 404, no case row, no link", cross.status === 404 && allCases() === k1 && allLinks() === m1 && casesOf(rhea.id) === r1, [cross.status, cross.text.slice(0, 200)]);
  const wp = await newCase(TA, rhea.id, body({ linkFrom: { caseId: X, kind: "WORKER_PERMIT" } }));
  ok("RQ-07-P2 D4 fail: linkFrom with kind WORKER_PERMIT (the system's own link) → 400 naming the field, no case", wp.status === 400 && /linkFrom/.test(wp.text) && allCases() === k1 && allLinks() === m1, [wp.status, wp.text.slice(0, 300)]);
  const lim = await newCase(TL, rhea.id, body({ linkFrom: { caseId: Y, kind: "RELATED" } }));
  ok("RQ-07-P2 D4 fail: a user with agent/case:create but not agent/case:edit → 403 with linkFrom, no case, no link", lim.status === 403 && allCases() === k1 && allLinks() === m1, [lim.status, lim.text.slice(0, 200)]);
  const notMine = await newCase(TA, rhea.id, body({ linkFrom: { caseId: randomUUID(), kind: "RELATED" } }));
  ok("RQ-07-P2 D4 fail: linkFrom naming no case → 404 in the same words, no case", notMine.status === 404 && notMine.body?.detail === cross.body?.detail && allCases() === k1, [notMine.status, notMine.body?.detail]);

  // ---------------------------------------------------------------------------------------------- D5
  const e0 = Number(sql(`select count(*) from audit_event where action = 'case.opened'`));
  sql(`create or replace function rq07b_link_throws() returns trigger language plpgsql as $f$ begin raise exception 'rq07b: the link step made to throw'; end $f$;
    create trigger rq07b_link_throws before insert on case_link for each row execute function rq07b_link_throws()`);
  let thrown: Ans;
  try { thrown = await newCase(TA, rhea.id, body({ linkFrom: { caseId: X, kind: "RELATED" } })); }
  finally { sql(`drop trigger if exists rq07b_link_throws on case_link; drop function if exists rq07b_link_throws()`); }
  ok("RQ-07-P2 D5 fail: the link step made to throw → the whole opening rolls back: an error answer, no case, no link, no case.opened line",
    thrown.status >= 400 && allCases() === k1 && allLinks() === m1 && casesOf(rhea.id) === r1 && Number(sql(`select count(*) from audit_event where action = 'case.opened'`)) === e0, [thrown.status, thrown.text.slice(0, 200)]);
  const plain = await newCase(TA, rhea.id, body());
  ok("RQ-07-P2 D5 pass (stand-in): with the step back to normal a New case without linkFrom opens as RQ-03 does, with no link", plain.status === 201 && allLinks() === m1 && casesOf(rhea.id) === r1 + 1, plain.status);
} finally {
  putBack();
  ok("RQ-07-P2 teardown: the stand-in role's keys are put back as they were", roleKeys() === keysBefore, [roleKeys(), keysBefore]);
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
