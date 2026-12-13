// DEMO-RESET-TIMELINE (BACKLOG, Answers Lead on https://github.com/expat-ready/xpatready/pull/6799, its review's
// Pre-existing 5): a demo reset deletes the case side's clients but keeps the won prospect's trail, and FO-8's catch-up
// (case-clients/prospect-won.ts, run by live.ts's poll) remakes the same client. It used to write a second
// `client.created` line on the prospect each time, so the timeline grew with every reset. On an isolated copy (its own
// database and port, never :4400), through the copy's own routes and poll, the database read underneath:
//   T1 pass: a first win writes its one `client.created` line (the timeline shows it).
//   T2 the fix: resets in a row, each followed by the poll remaking the client (the same front-office person, the same
//      code), leave the timeline the same length (FAILS on main 6e736dcb7: one more line on every reset).
//      `client.created` (the outbox event) is still sent for each remade client. The first reset of a copy may move
//      the codes once (a code held by a client a reset does not remake); then T4 asks for one line naming the new code.
//   T4 (review r1 I1): four prospects won in an order their ids do not follow: after each reset every prospect's newest
//      `client.created` line names the code its client has now, never another prospect's client (FAILS with the
//      catch-up in prospect-id order, main's, once the line is kept), and the clients keep their win order of codes.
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

  // Three more won after Ana, for T4: the catch-up must remake them in the order they were won, whatever their ids.
  const more = [await won("Quin"), await won("Rex"), await won("Sol")];
  for (const m of more) await clientNow(m);
  const all = [ana, ...more];
  /** Each prospect: does its newest client.created line name the code its client has now? */
  const named = async () => {
    const out: Record<string, string> = {};
    for (const pid of all) {
      const now = await clientNow(pid);
      const said = sql(`select detail->>'clientNumber' from audit_event where entity = 'fo_prospect' and entity_key = '${pid}' and action = 'client.created' order by at desc, id limit 1`);
      out[pid.slice(0, 8)] = `${said} / CL-${String(now?.number ?? 0).padStart(5, "0")}`;
    }
    return out;
  };
  const allTrue = (o: Record<string, string>) => Object.values(o).every((v) => v.split(" / ")[0] === v.split(" / ")[1]);
  const n0 = await named();
  ok("DEMO-RESET-TIMELINE T4 setup: four won prospects, each line naming its client's code", allTrue(n0), n0);
  const lines0 = all.map((pid) => lines(pid));

  // ------------------------------------------------- the first reset: a line only where the code really changed
  // A reset starts the client numbers again and remakes only won prospects' clients, so a code held before by a client
  // the reset does not remake (the copy's own sample clients) moves every later one down once: each such prospect gets
  // one line naming its new code (I1: never the old code, now another client's), and a client whose code stays writes none.
  await reset();
  const c1 = await clientNow(ana, c0?.id);
  const n1 = await named(), lines1 = all.map((pid) => lines(pid)), t1 = await timeline(ana);
  ok("DEMO-RESET-TIMELINE T4 pass (review r1 I1): after a reset every won prospect's newest line names the code its client has now; a prospect gains a line only if its code changed",
    !!c1 && allTrue(n1) && all.every((pid, i) => lines1[i] === lines0[i] + (n0[pid.slice(0, 8)].split(" / ")[1] === n1[pid.slice(0, 8)].split(" / ")[1] ? 0 : 1)),
    [n0, n1, lines0, lines1]);
  const codes1 = all.map((pid) => Number(n1[pid.slice(0, 8)].split(" / ")[1].slice(3)));
  ok("DEMO-RESET-TIMELINE T4 pass (review r1 P1): the reset remakes the clients in the order they were won (Ana, Quin, Rex, Sol), so their codes keep that order (a catch-up in prospect-id order breaks it 23 times in 24)",
    codes1.every((c, i) => i === 0 || c > codes1[i - 1]), codes1);

  // ------------------------------------------------------------------- T2: two resets in a row add no line
  // client.created events: at least one more per reset (the remade client's). Not an exact count: the copy's poll (500 ms)
  // can also make a client in the reset's old workspace while the reset runs, which the reset then deletes.
  const e1 = events(ana);
  await reset();
  const c2 = await clientNow(ana, c1?.id);
  const t2 = await timeline(ana), n2 = await named();
  ok("DEMO-RESET-TIMELINE T2 pass: the next reset remakes the same client (the same front-office person, the same code), sends its client.created event, and writes no line: Ana's timeline is the same length",
    !!c2 && !!who && person(c2.id) === who && c2.number === c1?.number && events(ana) > e1 && lines(ana) === lines1[0] && t2.length === t1.length, [c2, c1, events(ana), lines(ana), t2, t1]);
  ok("DEMO-RESET-TIMELINE T2 pass: and no won prospect's timeline gains a line; every newest line still names its client's code",
    allTrue(n2) && all.every((pid, i) => lines(pid) === lines1[i]), [n2, lines1, all.map((pid) => lines(pid))]);
  const e2 = events(ana);
  await reset();
  const c3 = await clientNow(ana, c2?.id);
  const t3 = await timeline(ana);
  ok("DEMO-RESET-TIMELINE T2 pass: a reset in a row again: the timeline is still the same length, the same code, no line on any of the four",
    !!c3 && c3.number === c1?.number && events(ana) > e2 && t3.length === t1.length && all.every((pid, i) => lines(pid) === lines1[i]), [c3, events(ana), t3, t1, all.map((pid) => lines(pid))]);

  // ----------------------------------------------- T3: a line that names another client is no reason to say nothing
  // The trail is insert-only: the test alters its own stored line with the triggers off (as check_fo8_prospect_won.ts
  // alters an outbox row), so the prospect's newest line names a front-office person the remade client is not.
  sql(`set session_replication_role = replica; update audit_event set detail = jsonb_set(detail, '{foPersonId_after}', '"${randomUUID()}"') where entity = 'fo_prospect' and entity_key = '${ana}' and action = 'client.created'; select 1`);
  const before3 = lines(ana);
  await reset();
  const c4 = await clientNow(ana, c3?.id);
  const t4 = await timeline(ana);
  ok("DEMO-RESET-TIMELINE T3 fail: when the prospect's line names another front-office person, the remade client is not the same one, so its own line is written (one more line, the timeline one longer)",
    !!c4 && lines(ana) === before3 + 1 && t4.length === t3.length + 1, [c4, before3, lines(ana), t4, t3]);
} catch (e) {
  ok("DEMO-RESET-TIMELINE ran to the end", false, String((e as Error)?.stack ?? e).slice(0, 600));
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
