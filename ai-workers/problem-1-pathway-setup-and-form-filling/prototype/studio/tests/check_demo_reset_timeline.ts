// DEMO-RESET-TIMELINE (BACKLOG, Answers Lead on https://github.com/expat-ready/xpatready/pull/6799, its review's
// Pre-existing 5): a demo reset deletes the case side's clients but keeps the won prospect's trail, and FO-8's catch-up
// (case-clients/prospect-won.ts, run by live.ts's poll) remakes the same client. It used to write a second
// `client.created` line on the prospect each time, so the timeline grew with every reset. On an isolated copy (its own
// database and port, never :4400), through the copy's own routes and poll, the database read underneath:
//   T1 pass: a first win writes its one `client.created` line (the timeline shows it).
//   T2 the fix: two resets in a row, each followed by the poll remaking the client (the same front-office person; its
//      code may differ, as numbering starts again), leave the timeline the same length and one `client.created` line
//      (FAILS on main 6e736dcb7: 2, then 3). `client.created` (the outbox event) is still sent for each remade client.
//   T3 fail: when the prospect's line names another front-office person, the remade client is not "the same", and its
//      line is written.
// Sample rows only; US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh rt_drt 4438 start AI_LIVE=off PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_demo_reset_timeline.ts 4438 xr_studio_rt_drt
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4438), process.argv[3] ?? "xr_studio_rt_drt"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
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
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

try {
  // ---------------------------------------------------------------------------------------------- setup (Sample)
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
  if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
  const VV = vv();
  const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}'`)
    || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${VV}', 900, 'seed:demo-reset-timeline') returning id`);
  ok("DEMO-RESET-TIMELINE setup: the Sample firm, its front office and a service on a released Visitor visa are on the copy", !!A && fo.failed.length === 0 && !!VV && !!service, fo.failed);
  const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
  const signIn = async (): Promise<string> => {
    const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true });
    if (r.body?.token) return r.body.token as string;
    console.error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
  };
  let TA = await signIn();

  /** A won Sample prospect of firm A: a lead on the service, engaged, conflict-checked and converted. */
  const won = async (given: string) => {
    const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}', 'Sample', 'drt.${given.toLowerCase()}.${run}@example.org', 'seed:demo-reset-timeline', now()) returning id`);
    const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${p}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:demo-reset-timeline', now()) returning id`);
    const prospectId = (await api(TA, "POST", `/front-office/leads/${lead}/engage`)).body?.id as string;
    const cc = await api(TA, "POST", "/front-office/conflict-checks", { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
    const cv = await api(TA, "POST", `/front-office/prospects/${prospectId}/convert`, {});
    if (!prospectId || cc.status !== 201 || cv.status !== 200) throw new Error(`win ${given}: ${cc.status} ${cv.status} ${cv.text.slice(0, 200)}`);
    return prospectId;
  };
  /** The prospect's client in the demo workspace as it is now (a reset makes a new one), made by the copy's own poll. */
  const clientNow = async (prospectId: string, notId = "") => {
    const until = Date.now() + 90_000;
    for (;;) {
      const c = sql(`select k.id || '|' || k.client_number from case_client k join workspace w on w.id = k.workspace_id where w.key = 'demo' and k.prospect_id = '${prospectId}' and k.id::text <> '${notId || "-"}'`);
      if (c) { const [id, number] = c.split("|"); return { id, number: Number(number) }; }
      if (Date.now() > until) return null;
      await sleep(200);
    }
  };
  const lines = (prospectId: string) => Number(sql(`select count(*) from audit_event where entity = 'fo_prospect' and entity_key = '${prospectId}' and action = 'client.created'`));
  const person = (clientId: string) => sql(`select fo_person_id from case_client where id = '${clientId}'`);
  const events = (prospectId: string) => Number(sql(`select count(*) from module_event where type = 'client.created' and payload->>'prospect_id' = '${prospectId}'`));
  const timeline = async (prospectId: string) => {
    const r = await api(TA, "GET", `/front-office/prospects/${prospectId}/timeline`);
    const list = Array.isArray(r.body) ? r.body : (r.body?.lines ?? r.body?.items ?? null);
    return { status: r.status, length: Array.isArray(list) ? list.length : -1, said: JSON.stringify(list ?? r.body).match(/became client CL-\d{5}/g)?.length ?? 0 };
  };
  const reset = async () => {
    const r = await api(null, "POST", "/demo/reset", { confirm: "RESET" }, "user-A");
    if (r.status >= 300) throw new Error(`reset: ${r.status} ${r.text.slice(0, 300)}`);
    TA = await signIn();   // a session outlives the reset; signed in again all the same, so a refusal is never the reset's
  };

  // ------------------------------------------------------------------------------- T1: a first win writes its line
  const ana = await won("Ana");
  const c0 = await clientNow(ana);
  const t0 = await timeline(ana);
  const who = c0 ? person(c0.id) : "";   // read now: a reset deletes this client row
  ok("DEMO-RESET-TIMELINE T1 pass: a first win makes the client and writes its one client.created line; the timeline (200) shows it",
    !!c0 && lines(ana) === 1 && events(ana) === 1 && t0.status === 200 && t0.length > 0 && t0.said === 1, [c0, lines(ana), events(ana), t0]);

  // ------------------------------------------------------------------- T2: two resets in a row add no line
  await reset();
  const c1 = await clientNow(ana, c0?.id);
  const t1 = await timeline(ana);
  ok("DEMO-RESET-TIMELINE T2 pass: after a reset the poll remakes the same client (the same front-office person), its client.created event is sent, and no second line is written: the timeline is the same length",
    !!c1 && !!who && person(c1.id) === who && events(ana) === 2 && lines(ana) === 1 && t1.length === t0.length && t1.said === 1, [c1, events(ana), lines(ana), t1, t0]);
  await reset();
  const c2 = await clientNow(ana, c1?.id);
  const t2 = await timeline(ana);
  ok("DEMO-RESET-TIMELINE T2 pass: a second reset in a row: the client is remade again and the timeline is still the same length, one client.created line",
    !!c2 && person(c2.id) === who && events(ana) === 3 && lines(ana) === 1 && t2.length === t0.length && t2.said === 1, [c2, events(ana), lines(ana), t2]);

  // ----------------------------------------------- T3: a line that names another client is no reason to say nothing
  // The trail is insert-only: the test alters its own stored line with the triggers off (as check_fo8_prospect_won.ts
  // alters an outbox row), so the prospect's newest line names a front-office person the remade client is not.
  sql(`set session_replication_role = replica; update audit_event set detail = jsonb_set(detail, '{foPersonId_after}', '"${randomUUID()}"') where entity = 'fo_prospect' and entity_key = '${ana}' and action = 'client.created'; select 1`);
  await reset();
  const c3 = await clientNow(ana, c2?.id);
  const t3 = await timeline(ana);
  ok("DEMO-RESET-TIMELINE T3 fail: when the prospect's line names another front-office person, the remade client is not the same one, so its own line is written (2 lines, the timeline one longer)",
    !!c3 && lines(ana) === 2 && t3.length === t0.length + 1 && t3.said === 2, [c3, lines(ana), t3]);
} catch (e) {
  ok("DEMO-RESET-TIMELINE ran to the end", false, String((e as Error)?.stack ?? e).slice(0, 600));
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
