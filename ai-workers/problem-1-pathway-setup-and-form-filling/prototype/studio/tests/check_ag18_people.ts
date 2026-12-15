// AG18-PEOPLE point (2) (R1.35; AG-18-85; AG18-D13; Lead 2's narrowing, 14 Dec): on the people import a row marked as a
// client becomes a case client — a PERSON case_client linked to the person, numbered from the firm's one counter, the
// file's number kept as "Old system number", the file owner from the row (or none, noted). Through the one engine (dry
// run, run, undo), on a NEW firm made for this check (Sample), with a pass and a fail each:
//   DW1 50 people, all marked client → the trial run writes nothing and says "Becomes a client" on each; the run makes 50
//       people and 50 clients, numbered 1..50 from the counter, each linked to its person, old number kept, the file owner
//       the row's staff member (25) or none (25);
//   DW2 10 open matters through AG18-CASE on the same firm (client found by email among case clients) → 10 cases, each
//       on the right client; before the people run, the same rows are "no client of your firm" errors;
//   DW3 the people file run again → nothing added (no person, no client, the counter unchanged);
//   DW4 undo of the people batch → the 10 clients a case uses are kept with their people ("client_in_use"); the other 40
//       people and their clients are removed; a merge-made client (a known person marked client) is removed by its
//       batch's undo, the person kept;
//   DW5 the rules: an old number without the client mark, an old number another client has, a file owner not on the
//       firm's staff, a deactivated file owner (noted, no owner), a person already a client (nothing new);
//   DW6 firm walls: the Sample solo firm sees none of the new firm's clients, and its case import cannot find them.
// The engine (ImportService) runs in process with fake files, jobs and notifications, the real person target with the
// case side's client adapter, the real case target and the copy's own Runtime (as tests/check_ag18_case.ts). US$0, no
// network, no browser. Mutation: drop `client_in_use` in person.ts workedOnSince -> DW4 fails (the used clients' people
// are removed, so the delete fails or the client is lost); make the old-number index not unique -> DW5 race fails.
//   zsh studio/tools/isolated.sh ag18_people 4731 start && tsx studio/tests/check_ag18_people.ts 4731 xr_studio_ag18_people
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4731), DBN = process.argv[3] ?? "xr_studio_ag18_people";
process.env.DATABASE_URL = `postgresql://xr_studio@127.0.0.1:54329/${DBN}`;
const { call, sql } = client(PORT, DBN);
const { ok, summary } = recorder();

const comboKey = "vv.single";
const comboId = () => sql(`select c.id from combination c where c.combination_key='${comboKey}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId()) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }

const { Db, Workspace, Audit } = await import("../api/src/core.ts");
const { Programs } = await import("../api/src/programs.ts");
const { Runtime } = await import("../api/src/runtime.ts");
const { FO_PERSON_PORT } = await import("../ports/fo-person.ts");
const { foPersonPort } = await import("../api/src/front-office/people/fo-person-port.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { fakeEntitlements } = await import("../ports/entitlement.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { ImportService, reasonWords } = await import("../api/src/platform/import/engine.ts");
const { ImportTargets } = await import("../ports/import-target.ts");
const { fakeFiles } = await import("../ports/files.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeNotifications } = await import("../ports/notifications.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { consentStore } = await import("../api/src/platform/messages/consent/index.ts");
const { PersonImportTarget } = await import("../api/src/front-office/import-targets/person.ts");
const { CaseImportClients } = await import("../api/src/case-clients/import-client.ts");
const { CaseImportTarget } = await import("../api/src/case-import-target.ts");
const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");
const { ImportRowRefused } = await import("../ports/import-target.ts");
const { runContract } = await import("../ports/contracts/contract.ts");
const { importClientPortContract } = await import("../ports/contracts/import-client-port.contract.ts");
const { randomUUID } = await import("node:crypto");

@Module({ providers: [Db, Workspace, Audit, { provide: Programs, useValue: { startableMissing: async () => [] } }, Runtime, { provide: FO_PERSON_PORT, useValue: foPersonPort }] }) class ImportApp {}
const app = await NestFactory.createApplicationContext(ImportApp, { logger: false, abortOnError: false });
const runtime = app.get(Runtime), db = app.get(Db), ws = app.get(Workspace);
runtime.useEntitlements(fakeEntitlements());

const people = new PersonImportTarget(auditEvent, consentStore as never, new CaseImportClients(() => ws.id()));
const cases = new CaseImportTarget(runtime);
const targets = new ImportTargets<unknown>();
targets.register(people as never);
targets.register(cases as never);
const programs = { listFor: async () => ({ programs: [{ key: comboKey, label: "Visitor visa (Sample)", version: 1 }], services: [] }), offeredCheck: async () => async () => true };
const svc = new ImportService({ db: db as never, audit: auditEvent, files: fakeFiles(), targets: targets as never, jobs: fakeJobs(new FakeClock()), notifications: fakeNotifications(), now: () => new Date(), programs });

type Row = { row: number; outcome: string; reasons: { field: string; rule: string; words: string }[] };
try {
  const tag = Date.now().toString(36), key = `ag18p-${tag}`;
  // A new firm (Sample): an Owner who represents, a case officer, a deactivated colleague, and a reception role-less person.
  const R = `ag18p-r-${tag}`, O = `ag18p-o-${tag}`, G = `ag18p-g-${tag}`;
  await seedSampleFirms(db as never, [{ key, name: "Sample new firm (AG18-PEOPLE)", solo: false, defaultRepresentative: R, office: { country: "canada" },
    users: [{ id: R, name: "Sample Owner", email: `owner-${tag}@sample.invalid`, duties: ["case", "represent", "firm_admin"], licence: { body: "CICC", category: "rcic", number: "R000000" } },
      { id: O, name: "Sample Officer", email: `officer-${tag}@sample.invalid`, duties: ["case"], licence: null },
      { id: G, name: "Sample Former", email: `former-${tag}@sample.invalid`, duties: ["case"], licence: null }] } as never]);
  await seedSampleFirms(db as never);   // the Sample firms (the solo firm is firm B here)
  const F = sql(`select id from platform_firm where key = '${key}'`)!, FB = sql(`select id from platform_firm where key = 'sample-solo'`)!;
  sql(`update platform_staff set status = 'DEACTIVATED' where firm_id = '${F}' and actor_id = '${G}'`);
  const inF = <T,>(fn: () => Promise<T>) => withFirm(F, fn), inB = <T,>(fn: () => Promise<T>) => withFirm(FB, fn);
  const ctxOf = (firmId: string, firmKey: string, actor: string) => {
    const staffId = sql(`select id from platform_staff where firm_id = '${firmId}' and actor_id = '${actor}'`);
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${staffId}' and ended_at is null`).split(",").filter(Boolean);
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text in (${roles.map((r) => `'${r}'`).join(",") || "''"})`).split(",").filter((k) => k.startsWith("agent/"));
    return { staffId, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: Math.floor(Date.now() / 1000), via: "local" as const };
  };
  const S = ctxOf(F, key, R), SB = ctxOf(FB, "sample-solo", "user-S");
  const officerId = sql(`select id from platform_staff where firm_id = '${F}' and actor_id = '${O}'`);
  ok("setup: a new firm with its Owner (import and case keys), an officer, a deactivated colleague; no client yet",
    !!F && !!FB && S.keys.includes("agent/import:run") && S.duties.includes("case") && !!officerId && sql(`select count(*) from case_client where firm_id = '${F}'`) === "0", { F, keys: S.keys.length });
  await inF(() => svc.attest(S as never, { version: "2026-11-25.1", confirm: true }));
  await inB(() => svc.attest(SB as never, { version: "2026-11-25.1", confirm: true }));

  const PCOLS = { "First name": "givenNames", "Last name": "familyName", Email: "email", Client: "client", "Client number": "oldSystemNumber", "File owner": "fileOwner" };
  const csv = (cols: Record<string, string>, rows: string[][]) => new TextEncoder().encode([Object.keys(cols).join(","), ...rows.map((r) => r.join(","))].join("\n") + "\n");
  const batch = async (inX: typeof inF, s: typeof S, target: string, cols: Record<string, string>, rows: string[][], source: string, extra: Record<string, unknown> = {}) => {
    const up = await inX(() => svc.upload(s as never, { target, source, name: undefined } as never, csv(cols, rows)));
    const dry = await inX(() => svc.dryRun(s as never, up.id, { columns: cols, ...extra }));
    const prev = (await inX(() => svc.rows(s as never, up.id, {}))).rows as Row[];
    return { id: up.id as string, dry, prev };
  };
  const runIt = async (inX: typeof inF, s: typeof S, b: { id: string; dry: { dryRunHash: string | null } }, firm: string) => {
    await inX(() => svc.run(s as never, b.id, { dryRunHash: b.dry.dryRunHash }));
    await inX(() => svc.work(firm, b.id));
    return (await inX(() => svc.rows(s as never, b.id, { phase: "RUN" }))).rows as Row[];
  };
  const email = (i: number) => `p${i}-${tag}@sample.invalid`, oldNo = (i: number) => `M-${tag.toUpperCase()}-${1000 + i}`;
  const fifty = Array.from({ length: 50 }, (_, k) => k + 1).map((i) => ["Sample", `Client ${i}`, email(i), "yes", oldNo(i), i % 2 ? `officer-${tag}@sample.invalid` : ""]);

  // DW2 (fail first): before the people run the case rows find no client.
  const CCOLS = { "Client email": "clientEmail", "Case no.": "oldSystemNumber", Program: "program", Owner: "owner" };
  const MAP = { groups: [{ names: ["PR"], to: { kind: "PROGRAM" as const, key: comboKey }, confirmed: true }] };
  const ten = Array.from({ length: 10 }, (_, k) => k + 1).map((i) => [email(i), `OF-${tag}-${i}`, "PR", ""]);   // no owner: unassigned (a new firm's seeded officer is refused as a case officer by the opening, a question for the tech lead)
  const early = await batch(inF, S, "case", CCOLS, ten, `early-cases-${tag}.csv`, { programs: MAP });
  ok("DW2 fail: before the people import, all 10 matters are 'no client of your firm' errors (a case import never makes a client)",
    early.prev.length === 10 && early.prev.every((r) => r.outcome === "ERROR" && r.reasons.some((x) => x.rule === "client_not_found")), early.prev.slice(0, 2));

  // DW1: the trial run, then the run.
  const counter0 = sql(`select coalesce(max(client_number), 0) from case_client where firm_key = '${key}'`);
  const p1 = await batch(inF, S, "person", PCOLS, fifty, `people-${tag}.csv`);
  ok("DW1 trial run: 50 rows to create, each says 'Becomes a client', 25 say 'No file owner'; nothing written",
    p1.prev.length === 50 && p1.prev.every((r) => r.outcome === "CREATE" && r.reasons.some((x) => x.words.startsWith("Becomes a client")))
    && p1.prev.filter((r) => r.reasons.some((x) => x.rule === "client_no_owner")).length === 25 && sql(`select count(*) from case_client where firm_id = '${F}'`) === "0", p1.prev.slice(0, 2));
  const r1 = await runIt(inF, S, p1, F);
  const made = sql(`select count(*) || ':' || count(distinct c.client_number) || ':' || min(c.client_number) || ':' || max(c.client_number) || ':' || count(*) filter (where c.file_owner = '${officerId}') || ':' || count(*) filter (where c.file_owner is null)
    from case_client c join fo_person p on p.id = c.fo_person_id and p.firm_id = c.firm_id
    where c.firm_id = '${F}' and c.display_kind = 'PERSON' and c.import_batch_id = '${p1.id}' and c.old_system_number = 'M-${tag.toUpperCase()}-' || (1000 + substring(p.family_name from 8)::int) and c.display_name = 'Sample ' || p.family_name`);
  ok("DW1 run: 50 people, 50 clients (numbers 1..50 from the firm's counter, each on its person, old number kept, 25 with the officer as file owner, 25 none)",
    r1.filter((r) => r.outcome === "CREATE").length === 50 && sql(`select count(*) from fo_person where firm_id = '${F}' and email like 'p%-${tag}@sample.invalid'`) === "50"
    && made === `50:50:${Number(counter0) + 1}:${Number(counter0) + 50}:25:25`, { made, counter0 });
  ok("DW1: the old number is never the client number (Client code CL-00001.. comes from the counter)",
    sql(`select count(*) from case_client where firm_id = '${F}' and old_system_number = 'CL-' || lpad(client_number::text, 5, '0')`) === "0");

  // DW2: 10 open matters through AG18-CASE on the same firm.
  const c1 = await batch(inF, S, "case", CCOLS, ten, `cases-${tag}.csv`, { programs: MAP });
  const rc = await runIt(inF, S, c1, F);
  const right = sql(`select count(*) from runtime_case k join case_client c on c.id = k.client_id join fo_person p on p.id = c.fo_person_id
    where k.import_batch_id = '${c1.id}' and k.firm_id = '${F}' and k.old_system_number = 'OF-${tag}-' || substring(p.family_name from 8)`);
  ok("DW2 pass: all 10 cases open, each with the right client (the client whose person has the row's email)",
    rc.filter((r) => r.outcome === "CREATE").length === 10 && right === "10", { right, rc: rc.slice(0, 2) });

  // DW3: the people file again adds nothing.
  const counterBefore = sql(`select max(client_number) from case_client where firm_key = '${key}'`);
  const p2 = await batch(inF, S, "person", PCOLS, fifty, `people-${tag}-again.csv`);
  const r2 = await runIt(inF, S, p2, F);
  ok("DW3: the same 50 rows again → nothing new on every row (already clients), no person, no client, the counter unchanged",
    p2.prev.every((r) => r.outcome === "SKIP" && r.reasons.some((x) => x.rule === "nothing_new")) && r2.every((r) => r.outcome === "SKIP")
    && sql(`select count(*) from fo_person where firm_id = '${F}'`) === "50" && sql(`select count(*) from case_client where firm_id = '${F}'`) === "50"
    && sql(`select max(client_number) from case_client where firm_key = '${key}'`) === counterBefore, p2.prev.slice(0, 1));

  // DW5: the rules (each with its pass above or beside it).
  const p5 = await batch(inF, S, "person", PCOLS, [
    /* 1 */ ["Sample", "No mark", `nomark-${tag}@sample.invalid`, "", `X-${tag}`, ""],
    /* 2 */ ["Sample", "Taken", `taken-${tag}@sample.invalid`, "yes", oldNo(1).toLowerCase(), ""],
    /* 3 */ ["Sample", "Stranger", `stranger-${tag}@sample.invalid`, "yes", "", `nobody-${tag}@sample.invalid`],
    /* 4 */ ["Sample", "Former", `former-owner-${tag}@sample.invalid`, "yes", "", `former-${tag}@sample.invalid`],
    /* 5 */ ["Sample", "Maybe", `maybe-${tag}@sample.invalid`, "perhaps", "", ""],
    /* 6 */ ["Sample", "Not client", `notclient-${tag}@sample.invalid`, "no", "", ""],
    /* 7 */ ["Sample", "Dashes", `dashes-${tag}@sample.invalid`, "yes", "---", ""],
  ], `rules-${tag}.csv`);
  const pv = (n: number) => p5.prev.find((r) => r.row === n)!;
  const has = (n: number, rule: string) => pv(n).reasons.some((x) => x.rule === rule);
  ok("DW5: an old number without the client mark → error; another client's old number (any case) → error; a file owner not on the staff → error; 'perhaps' → error; '---' as an old number → error (breaker F5)",
    pv(1).outcome === "ERROR" && has(1, "needs_client") && pv(2).outcome === "ERROR" && has(2, "old_number_taken") && pv(3).outcome === "ERROR" && has(3, "owner_not_found") && pv(5).outcome === "ERROR" && has(5, "not_allowed_value")
    && pv(7).outcome === "ERROR" && has(7, "no_letter_or_digit"), p5.prev);
  ok("DW5: a deactivated file owner → noted, imported with no file owner; a 'no' row → a person only, no client line",
    pv(4).outcome === "CREATE" && has(4, "client_owner_inactive") && pv(6).outcome === "CREATE" && !pv(6).reasons.some((x) => x.field === "client"), [pv(4), pv(6)]);
  await runIt(inF, S, p5, F);
  ok("DW5 run: the deactivated owner's client has no file owner; the 'no' person is no client",
    sql(`select count(*) from case_client c join fo_person p on p.id = c.fo_person_id where c.firm_id = '${F}' and p.email = 'former-owner-${tag}@sample.invalid' and c.file_owner is null`) === "1"
    && sql(`select count(*) from case_client c join fo_person p on p.id = c.fo_person_id where c.firm_id = '${F}' and p.email = 'notclient-${tag}@sample.invalid'`) === "0");
  ok("DW5 words: the rules read in plain words", reasonWords(people as never, { field: "oldSystemNumber", rule: "old_number_taken" }) === "Old system number: is already another client's old system number in your firm"
    && reasonWords(people as never, { field: "client", rule: "client_new" }) === "Becomes a client: a client number from your firm's counter");

  // Review r1 I2: the old number is unique in the firm at the database, so two imports at once cannot both write one; the
  // adapter names the loser's row "old_number_taken" (the resolve check alone was check-then-insert).
  const dupe = (() => { try { sql(`update case_client set old_system_number = '${oldNo(2).toLowerCase()}' where firm_id = '${F}' and old_system_number = '${oldNo(3)}'`); return "written"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } })();
  const adapter = new CaseImportClients(() => ws.id());
  const loser = await inF(() => db.$transaction(async (tx) => {
    const p = await tx.foPerson.create({ data: { firmId: F, givenNames: "Sample", familyName: "Racer", email: `racer-${tag}@sample.invalid`, phoneReadable: true, createdBy: "test" } });
    try { await adapter.make(tx as never, { firmId: F, actor: `staff:${S.staffId}`, batchId: p5.id }, { foPersonId: p.id, displayName: "Sample Racer", oldSystemNumber: oldNo(4), fileOwner: null }); return "made"; }
    catch (e) { return e instanceof ImportRowRefused ? `${e.reason.field}:${e.reason.rule}` : String(e); }
    finally { await tx.foPerson.delete({ where: { id: p.id } }).catch(() => undefined); }
  }).catch((e: unknown) => String(e)));
  ok("DW5 race (review I2): the database refuses a second client with one old number in a firm (any case), and the adapter names the row 'old_number_taken'",
    /duplicate key value violates unique constraint "case_client_firm_id_old_system_number_key"/.test(dupe) && loser === "oldSystemNumber:old_number_taken", { dupe: dupe.slice(0, 200), loser });

  // A known person (the 'no' row's) marked client in a later batch: a merge that makes only the client.
  const pm = await batch(inF, S, "person", PCOLS, [["Sample", "Not client", `notclient-${tag}@sample.invalid`, "yes", `MM-${tag}`, ""]], `merge-${tag}.csv`);
  await runIt(inF, S, pm, F);
  const mergedClient = sql(`select count(*) from case_client c join fo_person p on p.id = c.fo_person_id where c.firm_id = '${F}' and p.email = 'notclient-${tag}@sample.invalid' and c.import_batch_id = '${pm.id}' and c.old_system_number = 'MM-${tag}'`);
  ok("DW5 merge: a known person marked client in a later file → MERGE, the person becomes a client (old number kept)", pm.prev[0]?.outcome === "MERGE" && mergedClient === "1", pm.prev);

  // DW6: firm walls.
  ok("DW6: the other firm sees none of the new firm's clients (as that firm)",
    (await inB(() => db.caseClient.count({ where: { oldSystemNumber: { startsWith: `M-${tag.toUpperCase()}` } } }))) === 0 && (await inF(() => db.caseClient.count({ where: { oldSystemNumber: { startsWith: `M-${tag.toUpperCase()}` } } }))) === 50);
  const cb = await batch(inB, SB, "case", CCOLS, [[email(1), `OFB-${tag}`, "PR", ""]], `b-cases-${tag}.csv`, { programs: MAP });
  const pb = await batch(inB, SB, "person", PCOLS, [["Sample", "Client 1", email(1), "yes", oldNo(1), ""]], `b-people-${tag}.csv`);
  ok("DW6: the other firm's case import cannot find the new firm's client; its people import treats the email as new (its own counter, the old number not 'taken')",
    cb.prev[0]?.outcome === "ERROR" && cb.prev[0].reasons.some((x) => x.rule === "client_not_found") && pb.prev[0]?.outcome === "CREATE" && !pb.prev[0].reasons.some((x) => x.rule === "old_number_taken"), [cb.prev, pb.prev]);

  // DW4: undo. The merge batch first (a later import added to a record of p5's), then the 50.
  await inF(() => svc.undo(S as never, pm.id, { confirm: true }));
  await inF(() => svc.undoWork(F, pm.id, S.staffId));
  ok("DW4 merge undo: the client the batch made is removed, the person kept",
    sql(`select count(*) from case_client where import_batch_id = '${pm.id}'`) === "0" && sql(`select count(*) from fo_person where firm_id = '${F}' and email = 'notclient-${tag}@sample.invalid'`) === "1");
  // Review r1 I1: a client note on an imported client no case uses (client 11): the note's delete trigger would take it
  // with the client, so the undo keeps the client and its person.
  sql(`insert into case_note (firm_id, workspace_id, case_client_id, note_key, version, text, author, by_actor)
    select c.firm_id, c.workspace_id, c.id, gen_random_uuid(), 1, 'Sample note', 'staff:${S.staffId}', 'staff:${S.staffId}' from case_client c join fo_person p on p.id = c.fo_person_id where c.firm_id = '${F}' and p.email = '${email(11)}'`);
  await inF(() => svc.undo(S as never, p1.id, { confirm: true }));
  await inF(() => svc.undoWork(F, p1.id, S.staffId));
  const undo = (await inF(() => svc.rows(S as never, p1.id, { phase: "UNDO" }))).rows as Row[];
  const kept = undo.filter((r) => r.outcome === "SKIP" && r.reasons.some((x) => x.rule === "client_in_use")).length, removed = undo.filter((r) => r.outcome === "CREATE").length;
  ok("DW4: undo of the people batch keeps the 10 clients a case uses and the one a note names (and their people), removes the other 39 people and their clients",
    kept === 11 && removed === 39 && sql(`select count(*) from case_client where import_batch_id = '${p1.id}'`) === "11"
    && sql(`select count(*) from runtime_case k join case_client c on c.id = k.client_id where k.import_batch_id = '${c1.id}' and c.import_batch_id = '${p1.id}'`) === "10"
    && sql(`select count(*) from fo_person where firm_id = '${F}' and email like 'p%-${tag}@sample.invalid'`) === "11", { kept, removed, undo: undo.slice(0, 2) });
  ok("DW4 fail (review I1): the note on the imported client survives the undo (a note is never lost to an undo)",
    sql(`select count(*) from case_note n join case_client c on c.id = n.case_client_id join fo_person p on p.id = c.fo_person_id where c.firm_id = '${F}' and p.email = '${email(11)}'`) === "1");
  ok("DW4: each removed client has its case-side audit line naming the undone import",
    sql(`select count(*) from audit_event where entity = 'case client' and action = 'removed' and detail->>'batchId' = '${p1.id}'`) === "39");

  // PF-0c: ImportClientPort's contract, run by its one adapter (CaseImportClients) on this new firm and the Sample solo firm.
  const harness = () => ({
    port: new CaseImportClients(() => ws.id()) as never, firmId: F, otherFirmId: FB,
    run: <T,>(firmId: string, fn: (tx: unknown) => Promise<T>) => withFirm(firmId, () => db.$transaction((tx) => fn(tx))),
    newPerson: async (firmId: string) => (await withFirm(firmId, () => db.foPerson.create({ data: { firmId, givenNames: "Sample", familyName: `Contract ${randomUUID().slice(0, 8)}`, phoneReadable: true, createdBy: "test" } }))).id,
    batchId: () => randomUUID(),
    staff: { active: `officer-${tag}@sample.invalid`, inactive: `former-${tag}@sample.invalid`, unknown: `nobody-${tag}@sample.invalid` },
    use: async (clientId: string) => { sql(`insert into case_note (firm_id, workspace_id, case_client_id, note_key, version, text, author, by_actor) select firm_id, workspace_id, id, gen_random_uuid(), 1, 'Sample note', 'staff:${S.staffId}', 'staff:${S.staffId}' from case_client where id = '${clientId}'`); },
  });
  await runContract(importClientPortContract, "CaseImportClients", harness, ok);
} catch (e) {
  ok("the check ran to its end", false, String((e as Error)?.stack ?? e));
} finally {
  await app.close();
}
process.exit(summary());
