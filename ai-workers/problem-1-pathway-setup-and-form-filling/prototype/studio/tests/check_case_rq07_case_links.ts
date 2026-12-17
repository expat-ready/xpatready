// RQ-07 part 1 (BACKLOG row RQ-07, R1.3; AG-7-53 r1-r6; design/rq-rows-shape-2026-11-24.md §3): case_link and its API.
// Each "Done when" line, a pass and a fail:
//   DW1 link and end a link between two cases of the firm, listed from both ends (a link of a kind not on the list, a
//       case linked to itself and a second ACTIVE link of the same pair and kind are refused);
//   DW2 a link to another firm's case → 404 and no row; the database's composite key refuses a direct cross-firm insert;
//   DW3 an ended link stays readable and cannot be re-ended (409); the database refuses a second end, a change and a delete;
//   DW4 a user without access to the other case sees its number only (no id); one without access to this case: 404;
//   DW5 one audit line per link and per end;
//   DW6 the routes: making and ending need agent/case:edit, reading agent/case:show (PF-4's declared keys).
//   MUT the mutation: the firm part dropped from the key (a scratch copy where the foreign keys name the case id only) →
//       the cross-firm insert line fails (the insert goes through).
//   M1-M3 the migration: its own later stamp; applies on top of existing cases (from empty: the isolated copy itself), not
//       twice; rollback.sql undoes it and it applies again.
// Fixture cases are written in SQL (replica role, as check_csc1_count.ts does) in this check's own workspace; the service
// runs in this process on the copy's database (the same CaseLinks class the routes call). No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh rq07 4737 start && tsx studio/tests/check_case_rq07_case_links.ts 4737 xr_studio_rq07
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { client, recorder } from "./runtime/api.ts";
import { CSW1_PART2, SAMPLE_FIRMS_SQL } from "./runtime/sample-firms.ts";

const PORT = Number(process.argv[2] ?? 4737), DBN = process.argv[3] ?? "xr_studio_rq07";
process.env.DATABASE_URL = `postgresql://xr_studio@127.0.0.1:54329/${DBN}`;
const { sql } = client(PORT, DBN);
const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = "20261212160000_shared__rq07_case_links";
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const errOf = (fn: () => unknown) => { try { fn(); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };

const { Db } = await import("../api/src/core.ts");
const { CaseLinks } = await import("../api/src/case-links.ts");
const { CaseLinksController } = await import("../api/src/features/case-links.ts");
const { PLATFORM_ACCESS } = await import("../api/src/platform/identity/keys.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");

@Module({ providers: [Db, CaseLinks] }) class LinksApp {}
const app = await NestFactory.createApplicationContext(LinksApp, { logger: false, abortOnError: false });
const links = app.get(CaseLinks), db = app.get(Db);

type Out = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely, as in the other checks
const run = async (fn: () => Promise<unknown>): Promise<Out> => {
  try { return { status: 200, body: await fn() }; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => unknown; message?: string }; return { status: x.getStatus?.() ?? 500, body: x.getResponse?.() ?? x.message }; }
};

let scratch = "";
try {
  await seedSampleFirms(db);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`)!, FB = sql(`select id from platform_firm where key = 'sample-solo'`)!;
  const W = randomUUID(), tag = Date.now().toString(36);
  sql(`insert into workspace (id, key, label) values ('${W}', 'rq07-${tag}', 'RQ-07 check')`);
  const CMB = randomUUID(), PW = randomUUID();
  sql(`set session_replication_role = replica;
    insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by) values ('${PW}', '${W}', 'rq07-${tag}-pw', 'PATHWAY', 'Sample individual', 'INDIVIDUAL', 'seed');
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${PW}', 'rq07-${tag}', 'Sample', '[]', 'seed')`);
  let n = 0;
  const newCase = (firmKey: string, firmId: string) => {
    const id = randomUUID(), no = `C-1999-${String(++n).padStart(5, "0")}`;
    sql(`set session_replication_role = replica; select set_config('app.firm_id', '${firmId}', false);
      insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id) values ('${id}', '${W}', '${CMB}', 'user-P', 'user-O', '${no}', '${firmKey}', '${firmId}')`);
    return { id, no };
  };
  const A1 = newCase("sample-firm", FA), A2 = newCase("sample-firm", FA), A3 = newCase("sample-firm", FA), B1 = newCase("sample-solo", FB);
  // Staff: one who sees every case of firm A (view.all), one who sees only their own (view.own, on A1's team), one of firm B.
  const staff = async (firmId: string, who: string) => withFirm(firmId, async () => (await db.platformStaff.create({ data: { firmId, actorId: `rq07-${tag}-${who}`, email: `rq07-${tag}-${who}@sample.invalid`, displayName: `Sample ${who}` } })).id);
  const ctx = (firmId: string, staffId: string, keys: string[]) => ({ staffId, firmId, firmKey: firmId === FA ? "sample-firm" : "sample-solo", roles: ["OWNER"], keys, duties: [], authTime: Date.now(), via: "local" as const });
  const ALL = ["agent/case:view.all", "agent/case:show", "agent/case:edit"], OWN = ["agent/case:view.own", "agent/case:show", "agent/case:edit"];
  const all = ctx(FA, await staff(FA, "all"), ALL), own = ctx(FA, await staff(FA, "own"), OWN), solo = ctx(FB, await staff(FB, "solo"), ALL);
  sql(`select set_config('app.firm_id', '${FA}', false); insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), '${FA}', '${W}', '${A1.id}', '${own.staffId}', 'OFFICER', 'rq07')`);
  const inA = <T,>(fn: () => Promise<T>) => withFirm(FA, fn), inB = <T,>(fn: () => Promise<T>) => withFirm(FB, fn);
  const count = (where = "true") => Number(sql(`select count(*) from case_link where ${where} and (from_case_id in ('${A1.id}','${A2.id}','${A3.id}','${B1.id}') or to_case_id in ('${A1.id}','${A2.id}','${A3.id}','${B1.id}'))`));
  const audits = (action: string, caseId: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and entity = 'case' and entity_key = '${caseId}'`));
  ok("setup: both Sample firms, four fixture cases (three of firm A, one of firm B), three staff", !!FA && !!FB && !!all.staffId && !!own.staffId && !!solo.staffId, { FA, FB });

  // DW1
  const made = await run(() => inA(() => links.link(all, A1.id, { toCaseId: A2.id, kind: "REAPPLICATION_OF" })));
  const LID = made.body?.id as string;
  const fromA1 = await run(() => inA(() => links.list(all, A1.id))), fromA2 = await run(() => inA(() => links.list(all, A2.id)));
  const l1 = fromA1.body?.links?.[0], l2 = fromA2.body?.links?.[0];
  ok("RQ-07 DW1 pass: a staff member links two cases of the firm; the link is listed from both ends with its kind, the other case's number and id, and its direction",
    made.status === 200 && made.body?.status === "ACTIVE" && fromA1.body?.links?.length === 1 && fromA2.body?.links?.length === 1
      && l1?.id === LID && l1?.direction === "from" && l1?.other?.id === A2.id && l1?.other?.caseNumber === A2.no && l1?.kind === "REAPPLICATION_OF"
      && l2?.id === LID && l2?.direction === "to" && l2?.other?.id === A1.id && l2?.other?.caseNumber === A1.no && l2?.other?.canOpen === true,
    { made, l1, l2 });
  const badKind = await run(() => inA(() => links.link(all, A1.id, { toCaseId: A3.id, kind: "SIBLING" })));
  const self = await run(() => inA(() => links.link(all, A1.id, { toCaseId: A1.id, kind: "RELATED" })));
  const twice = await run(() => inA(() => links.link(all, A2.id, { toCaseId: A1.id, kind: "REAPPLICATION_OF" })));
  const extra = await run(() => inA(() => links.link(all, A1.id, { toCaseId: A3.id, kind: "RELATED", note: "x" })));
  ok("RQ-07 DW1 fail: a kind not on the list (400), a case linked to itself (400), a second ACTIVE link of the same pair and kind the other way round (409 LINK_EXISTS) and an unknown field (400) are refused; nothing more is written",
    badKind.status === 400 && self.status === 400 && self.body?.code === "SELF_LINK" && twice.status === 409 && twice.body?.code === "LINK_EXISTS" && extra.status === 400 && count() === 1,
    { badKind: [badKind.status, badKind.body?.detail], self: [self.status, self.body?.code], twice: [twice.status, twice.body?.code], extra: extra.status, rows: count() });

  // DW2
  const cross = await run(() => inA(() => links.link(all, A1.id, { toCaseId: B1.id, kind: "RELATED" })));
  const crossBack = await run(() => inB(() => links.link(solo, B1.id, { toCaseId: A1.id, kind: "RELATED" })));
  const readOther = await run(() => inB(() => links.list(solo, A1.id)));
  ok("RQ-07 DW2 pass: a link to another firm's case is 404 (either way round), nothing written; another firm's staff cannot read this case's links (404)",
    cross.status === 404 && crossBack.status === 404 && readOther.status === 404 && count() === 1, { cross: [cross.status, cross.body?.detail], crossBack: crossBack.status, readOther: readOther.status, rows: count() });
  const direct = errOf(() => sql(`select set_config('app.firm_id', '${FA}', false); insert into case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FA}', '${A1.id}', '${B1.id}', 'RELATED', 'sql')`));
  ok("RQ-07 DW2 fail: a direct insert of a cross-firm link is refused by the database's composite key (to case, firm)", /case_link_to_case_id_firm_id_fkey/.test(direct) && count() === 1, { direct: direct.slice(0, 200) });

  // DW3
  const ended = await run(() => inA(() => links.end(all, A2.id, LID)));
  const again = await run(() => inA(() => links.end(all, A1.id, LID)));
  const afterEnd = await run(() => inA(() => links.list(all, A1.id)));
  ok("RQ-07 DW3 pass: a link ended from either end stays readable from both, ENDED with when and by whom",
    ended.status === 200 && ended.body?.status === "ENDED" && !!ended.body?.endedAt && ended.body?.endedBy === `staff:${all.staffId}` && afterEnd.body?.links?.[0]?.status === "ENDED" && count() === 1,
    { ended: ended.body, list: afterEnd.body });
  const reEnd = errOf(() => sql(`update case_link set ended_at = now() where id = '${LID}'`));
  const reopen = errOf(() => sql(`update case_link set status = 'ACTIVE', ended_at = null, ended_by = null where id = '${LID}'`));
  const del = errOf(() => sql(`delete from case_link where id = '${LID}'`));
  const trunc = errOf(() => sql(`truncate case_link`));
  ok("RQ-07 DW3 fail: an ended link cannot be re-ended (409 LINK_ENDED); the database refuses changing it, re-opening it, deleting it and emptying the table",
    again.status === 409 && again.body?.code === "LINK_ENDED" && /only ends, once/.test(reEnd) && /only ends, once/.test(reopen) && /never deleted/.test(del) && /never deleted/.test(trunc) && count() === 1,
    { again: [again.status, again.body?.code], reEnd: reEnd.slice(0, 120), reopen: reopen.slice(0, 120), del: del.slice(0, 120), trunc: trunc.slice(0, 120) });
  // Break r1 (M1, m1, m2), as the app's own role with the firm walls on: no DELETE right (so a DELETE run from a trigger of
  // the caller's own cannot pass the guard's depth test), a link is written ACTIVE at the database's clock and ended at it,
  // and "by" is a plain actor id.
  const asApp = (q: string) => errOf(() => sql(`set role xr_app; select set_config('app.firm_id', '${FA}', false); ${q}`));
  const viaTrigger = asApp(`create temp table rq07_t (x int); create function pg_temp.rq07_zap() returns trigger language plpgsql as $z$ begin delete from public.case_link where id = '${LID}'; return null; end $z$;
    create trigger rq07_zap after insert on rq07_t for each row execute function pg_temp.rq07_zap(); insert into rq07_t values (1)`);
  const madeEnded = asApp(`insert into case_link (firm_id, from_case_id, to_case_id, kind, status, ended_at, ended_by, created_by) values ('${FA}', '${A2.id}', '${A3.id}', 'RELATED', 'ENDED', now(), 'sql', 'sql')`);
  const blankBy = asApp(`insert into case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FA}', '${A2.id}', '${A3.id}', 'RELATED', E'\\t')`);
  const backdated = asApp(`insert into case_link (firm_id, from_case_id, to_case_id, kind, created_by, created_at) values ('${FA}', '${A2.id}', '${A3.id}', 'STREAM_CHANGED', 'sql', '1990-01-01')`);
  const stamped = sql(`select (created_at > now() - interval '5 minutes')::text from case_link where from_case_id = '${A2.id}' and kind = 'STREAM_CHANGED'`);
  const endBack = asApp(`update case_link set status = 'ENDED', ended_by = 'sql', ended_at = '1900-01-01' where from_case_id = '${A2.id}' and kind = 'STREAM_CHANGED'`);
  const endStamp = sql(`select (ended_at > now() - interval '5 minutes')::text from case_link where from_case_id = '${A2.id}' and kind = 'STREAM_CHANGED'`);
  ok("RQ-07 DW3 fail (break r1): as the app's role, a DELETE run from a trigger of its own is refused (no DELETE right); a link written ENDED or with a blank \"by\" is refused; a back-dated create or end takes the database's clock",
    /permission denied/.test(viaTrigger) && /made ACTIVE/.test(madeEnded) && /case_link_by_ok/.test(blankBy) && backdated === "" && stamped === "true" && endBack === "" && endStamp === "true" && sql(`select count(*) from case_link where id = '${LID}'`) === "1",
    { viaTrigger: viaTrigger.slice(0, 160), madeEnded: madeEnded.slice(0, 120), blankBy: blankBy.slice(0, 120), backdated: backdated.slice(0, 120), stamped, endBack: endBack.slice(0, 120), endStamp });
  const relink = await run(() => inA(() => links.link(all, A1.id, { toCaseId: A2.id, kind: "REAPPLICATION_OF" })));
  ok("RQ-07 DW3 pass: once ended, the same two cases may be linked again with that kind (a new row; the ended one stays)", relink.status === 200 && count() === 3 && count("status = 'ENDED'") === 2, { relink: relink.status, rows: count() });

  // DW4: `own` may open A1 only (team row); A3 is outside their scope.
  const toA3 = await run(() => inA(() => links.link(all, A1.id, { toCaseId: A3.id, kind: "WORKER_PERMIT" })));
  const seen = await run(() => inA(() => links.list(own, A1.id)));
  const lineA3 = (seen.body?.links ?? []).find((l: { kind: string }) => l.kind === "WORKER_PERMIT"), lineA2 = (seen.body?.links ?? []).find((l: { kind: string; status: string }) => l.kind === "REAPPLICATION_OF" && l.status === "ACTIVE");
  ok("RQ-07 DW4 pass: a user who cannot open the other case sees its number only (no id, canOpen false), for every link of a case they can open",
    toA3.status === 200 && seen.status === 200 && lineA3?.other?.caseNumber === A3.no && lineA3?.other?.id === null && lineA3?.other?.canOpen === false && lineA2?.other?.id === null && lineA2?.other?.caseNumber === A2.no
      && !JSON.stringify(seen.body).includes(A3.id) && !JSON.stringify(seen.body).includes(A2.id),
    { seen: seen.body });
  const ownReads = await run(() => inA(() => links.list(own, A3.id)));
  const ownLinks = await run(() => inA(() => links.link(own, A1.id, { toCaseId: A3.id, kind: "RELATED" })));
  const ownEnds = await run(() => inA(() => links.end(own, A3.id, toA3.body?.id)));
  // Review r1 I1: ending, from a case they can open, a link to a case they cannot: the answer names the other case by number only.
  const toA3b = await run(() => inA(() => links.link(all, A1.id, { toCaseId: A3.id, kind: "RELATED" })));
  const ownEnd = await run(() => inA(() => links.end(own, A1.id, toA3b.body?.id)));
  ok("RQ-07 DW4 pass (review r1 I1): ending, from a case they can open, a link to a case they cannot, the answer shows the other case's number only (no id, canOpen false)",
    toA3b.status === 200 && ownEnd.status === 200 && ownEnd.body?.status === "ENDED" && ownEnd.body?.other?.id === null && ownEnd.body?.other?.canOpen === false && ownEnd.body?.other?.caseNumber === A3.no && !JSON.stringify(ownEnd.body).includes(A3.id),
    { toA3b: toA3b.status, ownEnd: ownEnd.body });
  ok("RQ-07 DW4 fail: the same user reading the other case's links, linking to it or ending a link from it gets 404 in the words of another firm's case; nothing written",
    ownReads.status === 404 && ownLinks.status === 404 && ownEnds.status === 404 && count("status = 'ACTIVE'") === 2,
    { ownReads: ownReads.status, ownLinks: [ownLinks.status, ownLinks.body?.detail], ownEnds: ownEnds.status });

  // DW5
  ok("RQ-07 DW5 pass: one audit line per link made (on the case it was made from: four) and one per link ended (on the case it was ended from: one on A2, one on A1)",
    audits("case.link.created", A1.id) === 4 && audits("case.link.ended", A2.id) === 1 && audits("case.link.ended", A1.id) === 1,
    { created: audits("case.link.created", A1.id), endedA2: audits("case.link.ended", A2.id), endedA1: audits("case.link.ended", A1.id) });
  ok("RQ-07 DW5 fail: a refused link or end writes no audit line (none on B1 or A3, none for the second A2 → A1 attempt)",
    audits("case.link.created", B1.id) === 0 && audits("case.link.created", A2.id) === 0 && audits("case.link.ended", A3.id) === 0 && Number(sql(`select count(*) from audit_event where action like 'case.link.%' and detail->>'firmId' = '${FA}' and entity_key in ('${A1.id}','${A2.id}','${A3.id}')`)) === 6);

  // DW6: the declared keys (PF-4's guard reads them; a route without them would fall back to x-actor).
  const keysOf = (m: string) => (Reflect.getMetadata(PLATFORM_ACCESS, (CaseLinksController.prototype as unknown as Record<string, object>)[m]) as { keys?: string[] } | undefined)?.keys ?? [];
  ok("RQ-07 DW6 pass: making and ending a link declare agent/case:edit; reading declares agent/case:show",
    JSON.stringify(keysOf("link")) === '["agent/case:edit"]' && JSON.stringify(keysOf("end")) === '["agent/case:edit"]' && JSON.stringify(keysOf("list")) === '["agent/case:show"]', { link: keysOf("link"), end: keysOf("end"), list: keysOf("list") });
  ok("RQ-07 DW6 fail: no route of the controller is left undeclared (each names exactly one key, never a staff-only fallback)", ["link", "end", "list"].every((m) => keysOf(m).length === 1));

  // CS-V1 (CSV1-RQ07-ZOD): the route reads its body through the contract's schema before the service: a missing or a
  // malformed field is 400 naming the field (the case side's status, #2619; NIGHTLY-RED-1211 j_10 W5), and the service is
  // never called (nothing written); a correct body reaches it. A case id that is not a uuid is 404 before the body is read.
  let reached = 0;
  const route = new CaseLinksController({ link: async () => { reached++; return { ok: true }; } } as never);
  const viaRoute = (b: unknown) => run(async () => route.link({ platform: all }, A1.id, b));
  const rowsBefore = count();
  const missing = await viaRoute({ kind: "RELATED" }), malformed = await viaRoute({ toCaseId: "not-a-uuid", kind: "RELATED" });
  ok("CS-V1 RQ-07 route fail: a body with a missing field (no toCaseId) is 400 naming toCaseId and never reaches the service (so nothing can be written)",
    missing.status === 400 && missing.body?.code === "INVALID_BODY" && !!missing.body?.fields?.toCaseId && reached === 0 && count() === rowsBefore, { status: missing.status, fields: missing.body?.fields, reached });
  ok("CS-V1 RQ-07 route fail: a body with a malformed field (toCaseId not an id) is 400 naming toCaseId and never reaches the service (so nothing can be written)",
    malformed.status === 400 && malformed.body?.code === "INVALID_BODY" && !!malformed.body?.fields?.toCaseId && reached === 0 && count() === rowsBefore, { status: malformed.status, fields: malformed.body?.fields, reached });
  const badId = await run(async () => route.link({ platform: all }, "not-a-uuid", {}));
  ok("CS-V1 RQ-07 route fail (NIGHTLY-RED-1211, j_10 W5): a case id that is not a uuid is 404 even with a bad body, and never reaches the service",
    badId.status === 404 && badId.body?.code === "NOT_FOUND" && badId.body?.detail === "No such case in your firm." && reached === 0 && count() === rowsBefore, { status: badId.status, code: badId.body?.code, reached });
  const fine = await viaRoute({ toCaseId: A3.id, kind: "RELATED" });
  ok("CS-V1 RQ-07 route pass: a correct body reaches the service", fine.status === 200 && reached === 1, { status: fine.status, reached });

  // M1-M3 and the mutation, on a scratch copy.
  const migs = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
  const before = migs.filter((d) => d < NEW).at(-1) ?? "";
  ok(`RQ-07 M1 pass: the migration has its own stamp, later than every one before it (newest before it: ${before})`, migs.includes(NEW) && migs.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1 && before >= "20261212150000");
  scratch = `xr_studio_rq07_scratch_${process.pid}`;
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", scratch]); execFileSync(join(BIN, "createdb"), [...PG, scratch]);
  const S = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${scratch}`, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const F = (f: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${scratch}`, "-v", "ON_ERROR_STOP=1", "-q", "-f", f], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  for (const d of migs.filter((x) => x < NEW)) { if (d.startsWith(CSW1_PART2)) S(SAMPLE_FIRMS_SQL); F(join(MIG, d, "migration.sql")); }
  const SA = S(`select id from platform_firm where key = 'sample-firm'`), SB = S(`select id from platform_firm where key = 'sample-solo'`);
  const [c1, c2, c3] = [randomUUID(), randomUUID(), randomUUID()], SW = randomUUID();
  S(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id) values
    ('${c1}', '${SW}', '${randomUUID()}', 'user-P', 'user-O', 'C-1999-00001', 'sample-firm', '${SA}'), ('${c2}', '${SW}', '${randomUUID()}', 'user-P', 'user-O', 'C-1999-00002', 'sample-firm', '${SA}'), ('${c3}', '${SW}', '${randomUUID()}', 'user-P', 'user-O', 'C-1999-00003', 'sample-solo', '${SB}')`);
  // AG18-CASE: a later migration may add a column to runtime_case (additive); "unchanged" is every column the cases had
  // before, compared value for value, never the row's width.
  const caseCols = S(`select string_agg(quote_ident(column_name), ',' order by ordinal_position) from information_schema.columns where table_schema = current_schema() and table_name = 'runtime_case'`);
  const casesHash = () => S(`select md5(string_agg(row(${caseCols})::text, ',' order by id)) from runtime_case`);
  const casesBefore = casesHash();
  for (const d of migs.filter((x) => x >= NEW)) F(join(MIG, d, "migration.sql"));
  ok("RQ-07 M2 pass: on a copy with existing cases the migration applies (with every later one); the cases are unchanged and case_link starts empty",
    casesHash() === casesBefore && S(`select count(*) from case_link`) === "0");
  ok("RQ-07 M2 fail: the migration does not apply twice", /already exists/.test(errOf(() => F(join(MIG, NEW, "migration.sql")))));
  S(`create table if not exists _prisma_migrations (migration_name text)`);
  F(join(MIG, NEW, "rollback.sql"));
  const gone = S(`select count(*) from pg_class where relname = 'case_link'`) + S(`select count(*) from pg_proc where proname in ('case_link_guard', 'case_link_kept')`);
  F(join(MIG, NEW, "migration.sql"));
  ok("RQ-07 M3 pass: rollback.sql removes the table and its two functions, and the migration then applies again", gone === "00" && S(`select count(*) from pg_class where relname = 'case_link'`) === "1", { gone });
  // Review r1 I2: a case's own removal (fixtures, restores, the demo reset) takes its links through the key's cascade,
  // the one delete the guard lets through; a direct delete of the same link is refused.
  S(`set session_replication_role = origin; select set_config('app.firm_id', '${SA}', false); insert into case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${SA}', '${c1}', '${c2}', 'RELATED', 'sql')`);
  const directDel = errOf(() => S(`delete from case_link where from_case_id = '${c1}'`));
  const caseDel = errOf(() => S(`set session_replication_role = origin; delete from runtime_case where id = '${c1}'`));
  ok("RQ-07 M4 pass (review r1 I2): deleting a case takes its links (the cascade passes the guard); a direct delete of the link is refused",
    /never deleted/.test(directDel) && caseDel === "" && S(`select count(*) from case_link where from_case_id = '${c1}' or to_case_id = '${c1}'`) === "0", { directDel: directDel.slice(0, 160), caseDel: caseDel.slice(0, 300) });
  // The key check, then the mutation: the same insert with the firm part dropped from the foreign key.
  const crossScratch = `set session_replication_role = origin; select set_config('app.firm_id', '${SA}', false); insert into case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${SA}', '${c2}', '${c3}', 'RELATED', 'sql')`;
  ok("RQ-07 MUT (as built): on the scratch copy the cross-firm insert is refused by the composite key", /case_link_to_case_id_firm_id_fkey/.test(errOf(() => S(crossScratch))));
  S(`alter table case_link drop constraint case_link_from_case_id_firm_id_fkey, drop constraint case_link_to_case_id_firm_id_fkey;
    alter table runtime_case add constraint rq07_mut_id unique (id);
    alter table case_link add constraint case_link_to_case_id_fkey foreign key (to_case_id) references runtime_case(id), add constraint case_link_from_case_id_fkey foreign key (from_case_id) references runtime_case(id)`);
  const mutated = errOf(() => S(crossScratch));
  ok("RQ-07 MUT: with the firm part dropped from the key, the cross-firm insert goes through, so DW2's fail line would fail (the mutation is caught)", mutated === "" && S(`select count(*) from case_link where to_case_id = '${c3}'`) === "1", { mutated: mutated.slice(0, 200) });
} finally {
  if (scratch) execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", scratch]);
  await app.close();
}
process.exit(summary() ? 1 : 0);
