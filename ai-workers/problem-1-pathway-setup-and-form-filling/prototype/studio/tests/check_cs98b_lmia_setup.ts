// CS-98b part 1 (R1.98; BACKLOG CS-98b; brief design/briefs/CS-98b.md): open and set up an LMIA file, API only. Each
// Done-when line of the row that part 1 builds has a pass and a fail; the amendment's DW16, DW17 and DW18 too. Part 2's
// lines (the duplicate-file warning, Change stream) are the next PR's.
// On an isolated copy (its migrated database and the configured checkpoint's Visitor visa, an Individual combination),
// through an in-process app on the copy's database: PF-4's local sign-in and guard, the case firm door, the Runtime (its
// startable check stood in, its EntitlementPort the allow-all fake) and this row's feature. A Sample CORPORATE pathway
// with two combinations, each with a release whose corporate_rules are test fixtures (Sample values with made-up codes;
// the "cited" row's URL is example.invalid: a fixture of the shape, not a value). No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh rt_cs98b 4698 start && tsx studio/tests/check_cs98b_lmia_setup.ts 4698 xr_studio_rt_cs98b
import "reflect-metadata";
import { Module, RequestMethod } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { randomUUID } from "node:crypto";
import { ProspectWonPayload } from "../ports/events.ts";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4698), DBN = process.argv[3] ?? "xr_studio_rt_cs98b";
if (PORT === 4400 || DBN === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
process.env.DATABASE_URL = `postgresql://xr_studio@127.0.0.1:54329/${DBN}`;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
const { call: copyCall, sql } = client(PORT, DBN);
const { ok, summary } = recorder();
/** An INSERT … RETURNING through psql -A: its first line (psql adds the command tag after it). */
const ins = (q: string) => sql(q).split("\n").map((l) => l.trim()).find((l) => /^[0-9a-f-]{36}$/.test(l)) ?? "";

const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await copyCall("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const VV = comboId("vv.single");

const { ConfigReadGuard, Db, Workspace, Audit } = await import("../api/src/core.ts");
const { Programs } = await import("../api/src/programs.ts");
const { Runtime } = await import("../api/src/runtime.ts");
const { FO_PERSON_PORT } = await import("../ports/fo-person.ts");
const { foPersonPort } = await import("../api/src/front-office/people/fo-person-port.ts");
const { fakeEntitlements } = await import("../ports/entitlement.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const door = (await import("../api/src/features/case-firm-door.ts")).default;
const feature = (await import("../api/src/features/case-corporate.ts")).default;
const { CorporateSetup } = await import("../api/src/case-delivery/corporate/setup.ts");
const { CorporateClientController, CorporateFileController } = await import("../api/src/case-delivery/corporate/routes.ts");
const { factsOf } = await import("../api/src/case-delivery/corporate/summary.ts");
const { stepOf, recomputeStep } = await import("../api/src/case-delivery/corporate/step.ts");

const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const local = new LocalIdentity("cs98b-check-signing-key-0123456789abcdef", () => clock.now());
@Module({ controllers: [PlatformIdentityController, ...feature.controllers] as never[], providers: [Db, Workspace, Audit, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
  ...door.providers, { provide: Programs, useValue: { startableMissing: async () => [] } }, Runtime, { provide: FO_PERSON_PORT, useValue: foPersonPort }, ...feature.providers] as never[] }) class TestApp {}
const app = await NestFactory.create(TestApp, { logger: process.env.CS98B_LOG ? ["error"] : false, abortOnError: false });
await app.listen(0, "127.0.0.1");
const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api`;
app.get(Runtime).useEntitlements(fakeEntitlements());
const db = app.get(Db), svc = app.get(CorporateSetup) as unknown as { beforeCommit: (tx: unknown) => Promise<void> };
type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- responses read loosely, as in the other checks
const api = async (token: string | null, method: string, path: string, body?: unknown): Promise<Res> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: unknown = t; try { j = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: j };
};

try {
  await seedSampleFirms(db);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const W = await app.get(Workspace).id();
  const ro = sql(`select id from platform_staff where actor_id = 'cs98b-ro'`) || ins(`insert into platform_staff (id, firm_id, actor_id, email, display_name, updated_at) values (gen_random_uuid(), '${FA}', 'cs98b-ro', 'cs98b-ro@sample.invalid', 'Sample read-only', now()) returning id`);
  if (sql(`select count(*) from platform_role_grant where staff_id = '${ro}'`) === "0") sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', '${ro}', 'READ_ONLY', 'seed:cs98b')`);
  const tokenOf = async (firmKey: string, actorId: string) => { const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${actorId}: ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const TA = await tokenOf("sample-firm", "user-R"), TB = await tokenOf("sample-solo", "user-S"), TRO = await tokenOf("sample-firm", "cs98b-ro");

  // ---------------------------------------------------------------------------------------------- fixtures (Sample)
  const run = Date.now().toString(36);
  const SP = `sp${run}`, SQ = `sq${run}`;   // this run's own region codes, so an earlier run's fixture rows never meet these
  const cited = { url: "https://example.invalid/cs98b-fixture", page: "fixture", quote: "a fixture of a cited row", date: "2026-12-01" };
  const RULES = (keys: string[]) => [{ key: `cs98b.${run}`, label: "CS-98b fixture rules (Sample)", sha256: "0".repeat(64),
    wage_thresholds: [
      { applies_to: [keys[0]], effective_from: "2020-01-01", region: SP, hourly_cents: 3000, currency: "CAD", source_ref: "Sample" },
      { applies_to: [keys[0]], effective_from: "2020-01-01", region: SQ, hourly_cents: 2500, currency: "CAD", source_ref: cited }],
    prevailing_wages: [{ applies_to: keys, effective_from: "2020-01-01", occupation: "occ.one", region: SP, hourly_cents: 2800, source_ref: "Sample" }],
    advertising: [], validity: [],
    // The release's region list (review r1 M3: a location's province and region codes are checked against it).
    // Provinces only, as samples/lmia-rules.json's REGION list (fresh review I1): a city-area code is accepted because a row names it.
    reference_lists: [SP, SQ].map((code) => ({ applies_to: keys, effective_from: "2020-01-01", list: "REGION", code, label: `Sample region ${code}`, flags: null, source_ref: "Sample" })),
    restrictions: [
      { applies_to: keys, effective_from: "2020-01-01", kind: "LOW_WAGE_CAP", region: null, occupation_or_sector: "low_wage.any", exemptions: { stream: "low_wage" }, cap_share_percent: 10, small_employer_threshold: 10, source_ref: "Sample" },
      { applies_to: keys, effective_from: "2020-01-01", kind: "REFUSAL_TO_PROCESS", region: "cma.refused", occupation_or_sector: null, exemptions: { stream: "low_wage" }, cap_share_percent: null, small_employer_threshold: null, source_ref: "Sample" }] }];
  const pw = randomUUID(), pr = randomUUID(), pr2 = randomUUID(), HI = randomUUID(), OT = randomUUID(), K = [`cs98b-${run}-hi`, `cs98b-${run}-other`];
  sql(`set session_replication_role = replica;
    insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by) values ('${pw}', '${W}', 'cs98b-${run}-pw', 'PATHWAY', 'Sample corporate (CS-98b)', 'CORPORATE', 'seed'), ('${pr}', '${W}', 'cs98b-${run}-pr', 'PROGRAM', 'Sample LMIA high', null, 'seed'), ('${pr2}', '${W}', 'cs98b-${run}-pr2', 'PROGRAM', 'Sample LMIA other', null, 'seed');
    update program_def set parent_node_key = 'cs98b-${run}-pw' where id in ('${pr}', '${pr2}');
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${HI}', '${W}', '${pr}', '${K[0]}', 'Sample high', '[]', 'seed'), ('${OT}', '${W}', '${pr2}', '${K[1]}', 'Sample other', '[]', 'seed');
    insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis, pack_version_id)
      select gen_random_uuid(), r.workspace_id, x.id, 1, r.status, jsonb_set(r.snapshot::jsonb, '{corporate_rules}', '${JSON.stringify(RULES(K)).replace(/'/g, "''")}'::jsonb), r.sha256, r.summary, r.author_id, r.submitter_id, r.approver_id, r.basis, r.pack_version_id
      from config_release r cross join (values ('${HI}'::uuid), ('${OT}'::uuid)) x(id) where r.combination_id = '${VV}' and r.version = (select max(version) from config_release where combination_id = '${VV}')`);
  const company = (firm: string, firmKey: string, name: string, linked = true, checked: string | null = "NO_CONFLICT") => {
    const co = linked ? ins(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${name}', lower('${name}'), 'seed:cs98b', now()) returning id`) : "";
    // FO-13c's conflict check on the company (review r1 I1: the opening relies on it, as the other staff doors do).
    if (linked && checked) sql(`set session_replication_role = replica; insert into fo_conflict_check (id, firm_id, party_kind, company_id, searched_name, result, disclosure_text, checked_by)
      values (gen_random_uuid(), '${firm}', 'COMPANY', '${co}', '${name}', '${checked}', ${checked === "POTENTIAL_CONFLICT" ? "'Sample disclosure'" : "null"}, (select id from platform_staff where firm_id = '${firm}' order by created_at limit 1))`);
    return ins(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_company_id, fo_link_pending)
      values (gen_random_uuid(), '${W}', '${firmKey}', '${firm}', (select coalesce(max(client_number), 0) + 1 from case_client where firm_id = '${firm}'), '${name}', 'COMPANY', 'seed:cs98b', ${linked ? `'${co}'` : "null"}, ${!linked}) returning id`);
  };
  const CA = company(FA, "sample-firm", `Sample Employer A ${run}`), CNONE = company(FA, "sample-firm", `Sample Employer Unlinked ${run}`, false), CB = company(FB, "sample-solo", `Sample Employer B ${run}`);
  const locA = await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Head office", address: "1 Sample Street, Unit 2", province: SP });
  const locR = await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Plant", address: "9 Sample Road", province: SP, regionCodes: ["cma.refused"] });
  const locQ = await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Branch", address: "5 Sample Lane", province: SQ });
  const locB = await api(TB, "POST", `/runtime/clients/${CB}/corporate/locations`, { label: "Office B", address: "7 Sample Way", province: SP });
  const L = locA.body?.location?.id, LR = locR.body?.location?.id, LQ = locQ.body?.location?.id, LB = locB.body?.location?.id;
  ok("setup: an Individual released combination, two Sample corporate ones with fixture rules, company clients in both firms, locations added (201)", !!VV && [locA, locR, locQ, locB].every((r) => r.status === 201 && r.body?.created === true), [locA.status, locA.body, locB.status]);
  const same = await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Again", address: "1 sample street unit 2", province: SP });
  const asNew = await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Again", address: "1 SAMPLE STREET, UNIT 2.", province: SP, addAsNew: true });
  ok("AG-17-3 same-location offer: a matching address (case, spacing, punctuation ignored) offers \"Use it?\" and writes nothing; Add as new adds it (never blocks)",
    same.status === 201 && same.body?.created === false && same.body?.offer?.locationId === L && asNew.status === 201 && asNew.body?.created === true, [same.body, asNew.status]);

  const job = (o: Record<string, unknown> = {}) => ({ combinationId: HI, locationId: L, occupationRef: "occ.one", hourlyWageMinor: 3100, hoursPerWeek: 40, overtimeRule: "Sample: time and a half after 44 hours", duties: "Sample duties",
    expectedStart: "2027-03-01", durationMonths: 12, positionsRequested: 2, clientActor: "user-P", workforce: { total: 20, lowWage: 1 }, ...o });
  const openFile = (body: unknown, token = TA, clientId = CA) => api(token, "POST", `/runtime/clients/${clientId}/corporate/lmia-files`, body);
  const audits = (caseId: string) => Number(sql(`select count(*) from audit_event where entity_key = '${caseId}' and action like 'lmia_file.%'`));
  const fresh = async (caseId: string) => { const f = await factsOf(db, caseId); return f ? { stored: f.job.currentStep, fresh: stepOf(f).step } : null; };

  // ---------------------------------------------------------------------------------------------- 1 Individual refused
  const cases0 = Number(sql(`select count(*) from runtime_case`));
  let r = await openFile(job({ combinationId: VV }));
  ok("CS-98b 1 fail: an LMIA file on an Individual combination → 400 NOT_CORPORATE (\"This is not a corporate combination.\"); no case", r.status === 400 && r.body?.code === "NOT_CORPORATE" && Number(sql(`select count(*) from runtime_case`)) === cases0, r.body);
  const f1 = await openFile(job());
  const F1 = f1.body?.case?.id as string;
  ok("CS-98b 1 pass: on a Corporate combination with a COMPANY client → 201, one corp_job, 2 positions REQUESTED, the case on that combination and client",
    f1.status === 201 && sql(`select count(*) from corp_job where case_id = '${F1}'`) === "1" && sql(`select string_agg(status::text, ',' order by sequence) from corp_position where case_id = '${F1}'`) === "REQUESTED,REQUESTED"
    && sql(`select combination_id || '|' || client_id from runtime_case where id = '${F1}'`) === `${HI}|${CA}`, f1.body);
  r = await openFile(job(), TA, CNONE);
  ok("CS-98b 1 fail (brief DW15): a company client with no company record → 409 NO_COMPANY_RECORD and no case", r.status === 409 && r.body?.code === "NO_COMPANY_RECORD", r.body);

  // ---------------------------------------------------------------------------------------------- review r1 I1: the staff doors' gate
  const CNOCHK = company(FA, "sample-firm", `Sample Employer Unchecked ${run}`, true, null), CPOT = company(FA, "sample-firm", `Sample Employer Potential ${run}`, true, "POTENTIAL_CONFLICT");
  const locOf = async (cid: string) => (await api(TA, "POST", `/runtime/clients/${cid}/corporate/locations`, { label: "Site", address: `3 Sample Court ${cid.slice(0, 6)}`, province: SP })).body?.location?.id;
  const casesI1 = Number(sql(`select count(*) from runtime_case`));
  const noChk = await openFile(job({ locationId: await locOf(CNOCHK) }), TA, CNOCHK), pot = await openFile(job({ locationId: await locOf(CPOT) }), TA, CPOT);
  ok("review r1 I1 fail: a company with no conflict check → 409 CONFLICT_CHECK_REQUIRED; a potential conflict → 409 CONFLICT_CONSENT_NEEDED; no case opened",
    noChk.status === 409 && noChk.body?.code === "CONFLICT_CHECK_REQUIRED" && pot.status === 409 && pot.body?.code === "CONFLICT_CONSENT_NEEDED" && Number(sql(`select count(*) from runtime_case`)) === casesI1, [noChk.body, pot.body]);
  ok("review r1 I1 pass: the opening writes case.opened (prospect null, client type CORPORATE) and one front-office line on the company naming the conflict check, in its transaction",
    sql(`select payload->>'client_type' || '|' || coalesce(payload->>'prospect_id', 'null') || '|' || (payload->>'client_id') from module_event where type = 'case.opened' and subject_id = '${F1}'`) === `CORPORATE|null|${CA}`
    && sql(`select count(*) from audit_event where action = 'case.opened' and entity = 'fo_company' and case_id = '${F1}' and detail->>'conflictCheckId' is not null`) === "1");

  // ---------------------------------------------------------------------------------------------- review r2 I1: the offer half of the gate
  // A company client made from a won prospect (Sample): its "Open a case?" offer is the prospect's newest prospect.won
  // (prospect-won.ts offerOf); no conflict check is recorded for it, so only the offer lets the file open.
  const wonClient = (label: string, undone: boolean) => {
    const cid = company(FA, "sample-firm", `Sample Employer ${label} ${run}`, true, null), P = randomUUID();
    const co = sql(`select fo_company_id from case_client where id = '${cid}'`);
    const won = { firm_id: FA, firm_key: "sample-firm", prospect_id: P, lead_id: randomUUID(), won_via: "CONVERTED", retainer_id: null, representative_staff_id: null, representative_actor_id: null, owner_staff_id: null, interested_in: null,
      answers: { "person.given_names": null, "person.family_name": null, "person.email": null, "person.phone_number": null, "person.current_residence_country": null }, consent_ids: [], sealed_retainer_sha256: null,
      type: "CORPORATE", fromStageKey: "won", retainerSigned: false, subject: { subject: "COMPANY", company: { id: co, name: `Sample Employer ${label} ${run}` }, contacts: [{ personId: randomUUID(), givenNames: "Sample", familyName: "Contact", email: null, phone: null, roles: ["PRIMARY"], primaryContact: true }] }, duplicates: { matches: [] } };
    sql(`set session_replication_role = replica; update case_client set prospect_id = '${P}' where id = '${cid}';
      insert into module_event (id, firm_id, type, subject_id, payload) values (gen_random_uuid(), '${FA}', 'prospect.won', '${P}', '${JSON.stringify(ProspectWonPayload.parse(won)).replace(/'/g, "''")}'::jsonb)
      ${undone ? `; insert into module_event (id, firm_id, type, subject_id, payload) values (gen_random_uuid(), '${FA}', 'prospect.unconverted', '${P}', '{}'::jsonb)` : ""}`);
    return { cid, P };
  };
  const WON = wonClient("Won", false), UNDONE = wonClient("Undone", true);
  const casesR2 = Number(sql(`select count(*) from runtime_case`));
  const wd = await openFile(job({ locationId: await locOf(UNDONE.cid) }), TA, UNDONE.cid);
  ok("review r2 I1 fail: a client whose Convert was undone (offer WITHDRAWN) → 409 OFFER_WITHDRAWN; no case", wd.status === 409 && wd.body?.code === "OFFER_WITHDRAWN" && Number(sql(`select count(*) from runtime_case`)) === casesR2, wd.body);
  const LW = await locOf(WON.cid);
  const viaOffer = await openFile(job({ locationId: LW }), TA, WON.cid), FW = viaOffer.body?.case?.id as string;
  ok("review r2 I1 pass: an OPEN offer opens the file with no conflict check (the offer door points here); case.opened carries the prospect and CORPORATE; one fo_prospect line",
    viaOffer.status === 201 && sql(`select payload->>'prospect_id' || '|' || (payload->>'client_type') from module_event where type = 'case.opened' and subject_id = '${FW}'`) === `${WON.P}|CORPORATE`
    && sql(`select count(*) from audit_event where action = 'case.opened' and entity = 'fo_prospect' and entity_key = '${WON.P}' and case_id = '${FW}'`) === "1", [viaOffer.status, viaOffer.body?.code]);
  const second = await openFile(job({ locationId: LW }), TA, WON.cid);
  ok("review r2 I1 fail: the offer is used once: a second file for that client needs a clearing conflict check → 409 CONFLICT_CHECK_REQUIRED",
    second.status === 409 && second.body?.code === "CONFLICT_CHECK_REQUIRED" && sql(`select count(*) from runtime_case where client_id = '${WON.cid}'`) === "1", second.body);

  // ---------------------------------------------------------------------------------------------- review r1 M3: the region list
  const badProv = await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Bad", address: "11 Sample Row", province: SP.toUpperCase() });
  const badRegion = await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Bad", address: "12 Sample Row", province: SP, regionCodes: ["cma.unknown"] });
  ok("review r1 M3 fail: a province or a region code not on the release's region list → 400 on that field, nothing added",
    badProv.status === 400 && !!badProv.body?.fields?.province && badRegion.status === 400 && !!badRegion.body?.fields?.regionCodes && sql(`select count(*) from corp_employer_location where address like '1_ Sample Row'`) === "0", [badProv.body, badRegion.body]);

  // ---------------------------------------------------------------------------------------------- 2 the proposal and the reason
  const low = await api(TA, "POST", `/runtime/clients/${CA}/corporate/stream-proposal`, { locationId: L, hourlyWageMinor: 2900 });
  const high = await api(TA, "POST", `/runtime/clients/${CA}/corporate/stream-proposal`, { locationId: L, hourlyWageMinor: 3000 });
  ok("CS-98b 2 pass: a wage under the table's threshold proposes low-wage (pointing to no combination); at the threshold, high-wage pointing to the threshold row's own combination",
    low.status === 200 && low.body?.stream === "low_wage" && low.body?.combinations?.length === 0 && high.body?.stream === "high_wage" && high.body?.combinations?.map((x: { id: string }) => x.id).join() === HI, [low.body, high.body?.combinations]);
  const noReason = await openFile(job({ hourlyWageMinor: 2900 }));
  ok("CS-98b 2 fail: confirming the other stream without a reason → 400 REASON_REQUIRED on streamReason; nothing opened", noReason.status === 400 && noReason.body?.code === "REASON_REQUIRED" && !!noReason.body?.fields?.streamReason, noReason.body);
  const f2 = await openFile(job({ hourlyWageMinor: 2900, streamReason: "Sample: the employer asked for this stream" }));
  const F2 = f2.body?.case?.id as string;
  ok("CS-98b 2 pass: staff confirm the other stream with a reason → 201; the proposal, the chosen stream and the reason are recorded on the job and in its audit line",
    f2.status === 201 && sql(`select stream_proposed || '|' || stream || '|' || stream_reason from corp_job where case_id = '${F2}'`) === `low_wage|${K[0]}|Sample: the employer asked for this stream`
    && sql(`select detail->>'reason' from audit_event where entity_key = '${F2}' and action = 'lmia_file.file.opened'`) === "Sample: the employer asked for this stream", f2.body);

  // ---------------------------------------------------------------------------------------------- 3 Sample shown
  const q = await api(TA, "POST", `/runtime/clients/${CA}/corporate/stream-proposal`, { locationId: LQ, hourlyWageMinor: 2600 });
  ok("CS-98b 3 pass: a Sample threshold shows \"Sample\" in the response (source and flag), with its value and effective date", low.body?.threshold?.source === "Sample" && low.body?.threshold?.sample === true && low.body?.threshold?.hourlyCents === 3000 && low.body?.threshold?.effectiveFrom === "2020-01-01" && /Sample/.test(low.body?.why), low.body?.threshold);
  ok("CS-98b 3 fail: a cited row is never shown as Sample: its URL and date are given instead", q.status === 200 && q.body?.threshold?.sample === false && q.body?.threshold?.source?.url === cited.url && q.body?.threshold?.source?.date === cited.date && !/Sample/.test(q.body?.why), q.body);
  ok("AG-17-8: the threshold as read is stored on the job (value, source, date)", sql(`select threshold_read->>'source' || '|' || (threshold_read->>'hourlyCents') from corp_job where case_id = '${F2}'`) === "Sample|3000");

  // ---------------------------------------------------------------------------------------------- AG-17-10 prevailing wage
  const below = await openFile(job({ hourlyWageMinor: 3050, positionsRequested: 1, workforce: undefined, occupationRef: "occ.one" }));
  const noPw = await openFile(job({ occupationRef: "occ.two" }));
  const withPw = await openFile(job({ occupationRef: "occ.two", prevailingWageMinor: 3000, prevailingWageSource: "Sample: recorded by staff from the employer's survey" }));
  sql(`update corp_job set hourly_wage_minor = 2700 where case_id = '${below.body?.case?.id}'`);   // a wage below the table's 2800 (set straight, to read the check)
  const bw = await api(TA, "GET", `/runtime/cases/${below.body?.case?.id}/corporate/warnings`);
  ok("AG-17-10 pass: a table value and a wage below it → one CRITICAL PREVAILING_WAGE_BELOW", bw.body?.warnings?.filter((w: { code: string; level: string }) => w.code === "PREVAILING_WAGE_BELOW" && w.level === "CRITICAL").length === 1, bw.body);
  ok("AG-17-10 fail: no table value and none recorded → the open is refused as a required field (400 REQUIRED_FIELD on prevailingWageMinor), not a warning; recorded with its source → 201",
    noPw.status === 400 && noPw.body?.code === "REQUIRED_FIELD" && !!noPw.body?.fields?.prevailingWageMinor && withPw.status === 201, [noPw.body, withPw.status]);

  // ---------------------------------------------------------------------------------------------- 4 positions
  const w2 = (await api(TA, "GET", `/runtime/cases/${F2}/corporate/warnings`)).body?.warnings ?? [];
  const pos = sql(`select id from corp_position where case_id = '${F2}' order by sequence desc limit 1`);
  const a0 = audits(F2);
  r = await api(TA, "DELETE", `/runtime/cases/${F2}/corporate/positions/${pos}`);
  ok("CS-98b 4 pass: removing a position before submission → positions_requested drops by one, the low-wage cap check re-runs (15% → 10%: the CRITICAL clears) and one timeline line",
    r.status === 200 && sql(`select positions_requested from corp_job where case_id = '${F2}'`) === "1" && w2.some((w: { code: string }) => w.code === "LOW_WAGE_CAP") && !r.body?.warnings?.some((w: { code: string }) => w.code === "LOW_WAGE_CAP") && audits(F2) === a0 + 1, [r.status, w2.map((w: { code: string }) => w.code), r.body?.warnings]);
  /** C8.2's record of a submission on the file's current stage (as check_csc1_close.ts writes it). */
  const submit = (caseId: string) => sql(`set session_replication_role = replica;
    with s as (select id, workspace_id, firm_id from case_stage where case_id = '${caseId}' and state = 'CURRENT' limit 1),
    g as (insert into submission_group (id, workspace_id, case_id, kind, stage_id, firm_id) select gen_random_uuid(), workspace_id, '${caseId}', 'FAMILY', id, firm_id from s returning id, workspace_id, firm_id, stage_id),
    f as (insert into filing (id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, stage_id) select gen_random_uuid(), workspace_id, '${caseId}', id, gen_random_uuid(), 'sample', 'files_own', stage_id from g returning id, workspace_id, submission_group_id)
    insert into filing_record (id, workspace_id, case_id, filing_id, submission_group_id, our_reference, submitted_on, application_number, prepared_by, recorded_by, filed_facts, firm_id)
    select gen_random_uuid(), f.workspace_id, '${caseId}', f.id, f.submission_group_id, 'SAMPLE-REF', current_date, 'SAMPLE' || substr(md5(f.id::text), 1, 5), 'user-O', 'user-O', '[]', g.firm_id from f, g`);
  const F3 = withPw.body?.case?.id as string;
  submit(F3);
  const p3 = sql(`select id from corp_position where case_id = '${F3}' order by sequence limit 1`), a3 = audits(F3);
  const after = await Promise.all([api(TA, "DELETE", `/runtime/cases/${F3}/corporate/positions/${p3}`), api(TA, "POST", `/runtime/cases/${F3}/corporate/positions`), api(TA, "PATCH", `/runtime/cases/${F3}/corporate/job`, { duties: "Sample: changed duties" })]);
  ok("CS-98b 4 fail: removing (or adding) a position, or changing the job, after submission → 409 SUBMITTED; nothing changed, no line",
    after.every((x) => x.status === 409 && x.body?.code === "SUBMITTED") && sql(`select count(*) from corp_position where case_id = '${F3}'`) === "2" && audits(F3) === a3, after.map((x) => [x.status, x.body?.code]));

  // ---------------------------------------------------------------------------------------------- 7 waive
  const fr = await openFile(job({ locationId: LR, hourlyWageMinor: 2900, streamReason: "Sample: chosen on purpose", positionsRequested: 1 }));
  const FR = fr.body?.case?.id as string;
  const crit = (await api(TA, "GET", `/runtime/cases/${FR}/corporate/warnings`)).body?.warnings?.find((w: { code: string }) => w.code === "REFUSAL_TO_PROCESS");
  ok("fresh review I1 pass: with a REGION list of provinces only, a location with a refusal row's city-area code is added (201) and a low-wage file there raises REFUSAL_TO_PROCESS",
    locR.status === 201 && sql(`select region_codes::text from corp_employer_location where id = '${LR}'`) === "{cma.refused}" && fr.status === 201 && crit?.level === "CRITICAL", [locR.status, fr.status, crit]);
  const ar = audits(FR);
  const noWhy = await api(TA, "POST", `/runtime/cases/${FR}/corporate/warnings/REFUSAL_TO_PROCESS/waive`, {});
  ok("CS-98b 7 fail: a waive without a reason → 400 REASON_REQUIRED; nothing passed, no line", crit?.level === "CRITICAL" && noWhy.status === 400 && noWhy.body?.code === "REASON_REQUIRED" && sql(`select count(*) from corp_warning_pass where case_id = '${FR}'`) === "0" && audits(FR) === ar, [crit, noWhy.body]);
  const roW = await api(TRO, "POST", `/runtime/cases/${FR}/corporate/warnings/REFUSAL_TO_PROCESS/waive`, { reason: "Sample: exempt sector" });
  ok("CS-98b 7 fail: a role without agent/case:waive-deficiency (Read only) → 403; nothing passed", roW.status === 403 && sql(`select count(*) from corp_warning_pass where case_id = '${FR}'`) === "0", roW.body);
  const ack = await api(TA, "POST", `/runtime/cases/${FR}/corporate/warnings/REFUSAL_TO_PROCESS/acknowledge`, {});
  ok("BR-6 fail: a CRITICAL is never acknowledged in one click (409 WAIVE_NEEDED)", ack.status === 409 && ack.body?.code === "WAIVE_NEEDED", ack.body);
  const wv = await api(TA, "POST", `/runtime/cases/${FR}/corporate/warnings/REFUSAL_TO_PROCESS/waive`, { reason: "Sample: exempt sector" });
  ok("CS-98b 7 pass: with a reason by a holder of agent/case:waive-deficiency → passed, with its reason, and one audit line",
    wv.status === 200 && wv.body?.warnings?.find((w: { code: string }) => w.code === "REFUSAL_TO_PROCESS")?.passed?.reason === "Sample: exempt sector" && audits(FR) === ar + 1
    && sql(`select count(*) from audit_event where entity_key = '${FR}' and action = 'lmia_file.warning.waived'`) === "1", wv.body);

  // ---------------------------------------------------------------------------------------------- 8 another firm
  const fb = await openFile({ ...job({ locationId: LB, hourlyWageMinor: 3100 }), clientActor: "user-P" }, TB, CB);
  const FB1 = fb.body?.case?.id as string;
  const before = sql(`select row_to_json(j)::text from corp_job j where case_id = '${FB1}'`), pb = sql(`select id from corp_position where case_id = '${FB1}' limit 1`);
  const cross = await Promise.all([
    api(TA, "GET", `/runtime/cases/${FB1}/corporate`), api(TA, "GET", `/runtime/cases/${FB1}/corporate/summary`), api(TA, "GET", `/runtime/cases/${FB1}/corporate/warnings`),
    api(TA, "PATCH", `/runtime/cases/${FB1}/corporate/job`, { duties: "x" }), api(TA, "POST", `/runtime/cases/${FB1}/corporate/positions`), api(TA, "DELETE", `/runtime/cases/${FB1}/corporate/positions/${pb}`),
    api(TA, "POST", `/runtime/cases/${FB1}/corporate/warnings/LOW_WAGE_CAP/waive`, { reason: "Sample reason" }), api(TA, "POST", `/runtime/cases/${FB1}/corporate/warnings/X/acknowledge`, {}),
    api(TA, "PUT", `/runtime/cases/${FB1}/corporate/step-override`, { step: "EMPLOYER_ONBOARDING" }), api(TA, "DELETE", `/runtime/cases/${FB1}/corporate/step-override`),
    api(TA, "GET", `/runtime/clients/${CB}/corporate/locations`), api(TA, "POST", `/runtime/clients/${CB}/corporate/locations`, { label: "x", address: "1 Sample Street", province: SP }),
    api(TA, "POST", `/runtime/clients/${CB}/corporate/stream-proposal`, { locationId: LB, hourlyWageMinor: 100 }), openFile(job({ locationId: LB }), TA, CB)]);
  ok("CS-98b 8 pass: firm B's staff open their own file (201)", fb.status === 201, fb.body);
  ok("CS-98b 8 fail: firm A's staff on firm B's file or client → 404 on every route; firm B's file unchanged",
    cross.every((x) => x.status === 404) && sql(`select row_to_json(j)::text from corp_job j where case_id = '${FB1}'`) === before && sql(`select count(*) from corp_employer_location where client_id = '${CB}'`) === "1", cross.map((x) => x.status));

  // ---------------------------------------------------------------------------------------------- 8b a malformed id (R1.10, J-10 W5)
  // NIGHTLY-FIX-1215 (QA-1292): every route with a body checks its id before the body, as the other runtime routes do; the
  // body check is unchanged, so an unknown field on a well-formed id still answers 400 naming it.
  const withBody = (id: string, c: string): [string, string][] => [["POST", `/runtime/clients/${c}/corporate/locations`], ["POST", `/runtime/clients/${c}/corporate/stream-proposal`], ["POST", `/runtime/clients/${c}/corporate/lmia-files`],
    ["PATCH", `/runtime/cases/${id}/corporate/job`], ["POST", `/runtime/cases/${id}/corporate/warnings/LOW_WAGE_CAP/waive`], ["POST", `/runtime/cases/${id}/corporate/warnings/X/acknowledge`], ["PUT", `/runtime/cases/${id}/corporate/step-override`]];
  const unk = { pf28Unknown: "x" }, audits8b = audits(F1);
  const bad = await Promise.all(withBody("not-a-uuid", "not-a-uuid").map(([m, u]) => api(TA, m, u, unk)));
  ok("NIGHTLY-FIX-1215 fail: a malformed id with an unknown field in the body → 404 NOT_FOUND on each of the 7 body routes (the id first)",
    bad.every((x) => x.status === 404 && x.body?.code === "NOT_FOUND"), bad.map((x) => x.status));
  const good = await Promise.all(withBody(F1, CA).map(([m, u]) => api(TA, m, u, unk)));
  // Each body is strict: a route with a required field names that one first; PATCH job and acknowledge (every field optional) name the unknown one.
  const onlyUnknown = [3, 5].map((i) => good[i]!);
  ok("NIGHTLY-FIX-1215 pass: the firm's own well-formed id with an unknown field → 400 with a field error on each (the body check unchanged); PATCH job and acknowledge name pf28Unknown; nothing written",
    good.every((x) => x.status === 400 && !!x.body?.fields && Object.keys(x.body.fields).length > 0) && onlyUnknown.every((x) => JSON.stringify(x.body).includes("pf28Unknown")) && audits(F1) === audits8b,
    good.map((x) => [x.status, x.body?.code, Object.keys(x.body?.fields ?? {})]));

  // ---------------------------------------------------------------------------------------------- 9 audit in the transaction
  const a1 = audits(F1), p1 = sql(`select count(*) from corp_position where case_id = '${F1}'`);
  svc.beforeCommit = async () => { throw new Error("forced rollback (CS-98b 9)"); };
  const forced = await Promise.all([api(TA, "POST", `/runtime/cases/${F1}/corporate/positions`), api(TA, "PATCH", `/runtime/cases/${F1}/corporate/job`, { duties: "Sample: rolled back" })]);
  const casesBefore = sql(`select count(*) from runtime_case`), forcedOpen = await openFile(job());
  svc.beforeCommit = async () => {};
  ok("CS-98b 9 fail: a forced failure at commit leaves no audit line and no change (a position, the job, and an opening: no case, no job)",
    forced.every((x) => x.status === 500) && audits(F1) === a1 && sql(`select count(*) from corp_position where case_id = '${F1}'`) === p1 && sql(`select duties from corp_job where case_id = '${F1}'`) === "Sample duties"
    && forcedOpen.status === 500 && sql(`select count(*) from runtime_case`) === casesBefore, [forced.map((x) => x.status), forcedOpen.status]);
  const add = await api(TA, "POST", `/runtime/cases/${F1}/corporate/positions`);
  ok("CS-98b 9 pass: a change writes exactly one audit line, in its transaction", add.status === 201 && audits(F1) === a1 + 1 && sql(`select count(*) from corp_position where case_id = '${F1}'`) === String(Number(p1) + 1), [add.status, audits(F1), a1]);

  // ---------------------------------------------------------------------------------------------- DW18 Back to automatic
  const placed = await api(TA, "PUT", `/runtime/cases/${F1}/corporate/step-override`, { step: "EMPLOYER_DOCUMENTS" });
  const back = await api(TA, "PUT", `/runtime/cases/${F1}/corporate/step-override`, { step: "EMPLOYER_ONBOARDING" });
  ok("AG-17-55: placing a file forward → its step and \"Placed manually\" with who and when; placing it on an earlier step → 409 NOT_FORWARD",
    placed.status === 200 && placed.body?.currentStep === "EMPLOYER_DOCUMENTS" && placed.body?.placed?.by === `staff:${sql(`select id from platform_staff where actor_id = 'user-R'`)}` && !!placed.body?.placed?.at && back.status === 409 && back.body?.code === "NOT_FORWARD", [placed.body?.placed, back.body]);
  const roDel = await api(TRO, "DELETE", `/runtime/cases/${F1}/corporate/step-override`);
  ok("CS-98b DW18 fail: without agent/case:edit (Read only) → 403; the mark stays", roDel.status === 403 && sql(`select placed_step from corp_job where case_id = '${F1}'`) === "EMPLOYER_DOCUMENTS", roDel.body);
  const a18 = audits(F1), del = await api(TA, "DELETE", `/runtime/cases/${F1}/corporate/step-override`);
  ok("CS-98b DW18 pass: DELETE step-override before submission clears the mark (placed_step, by, at) with one audit line and recomputes the step",
    del.status === 200 && sql(`select coalesce(placed_step::text, '') || '|' || coalesce(placed_by, '') || '|' || (placed_at is null) || '|' || current_step from corp_job where case_id = '${F1}'`) === "||true|SET_UP" && audits(F1) === a18 + 1
    && sql(`select count(*) from audit_event where entity_key = '${F1}' and action = 'lmia_file.step.automatic'`) === "1", [del.status, del.body?.placed]);
  sql(`update corp_job set placed_step = 'EMPLOYER_ONBOARDING', placed_by = 'staff:x', placed_at = now() where case_id = '${F3}'`);
  const delAfter = await api(TA, "DELETE", `/runtime/cases/${F3}/corporate/step-override`);
  ok("CS-98b DW18 fail: after submission → 409; the mark is not cleared by the route", delAfter.status === 409 && delAfter.body?.code === "SUBMITTED" && sql(`select placed_step from corp_job where case_id = '${F3}'`) === "EMPLOYER_ONBOARDING", delAfter.body);
  sql(`update corp_job set placed_step = null, placed_by = null, placed_at = null where case_id = '${F3}'`);

  // ---------------------------------------------------------------------------------------------- DW14 the mark clears itself; review r1 I2, M2
  const f5 = await openFile(job({ positionsRequested: 1, workforce: undefined })), F5 = f5.body?.case?.id as string;
  const put5 = await api(TA, "PUT", `/runtime/cases/${F5}/corporate/step-override`, { step: "ADVERTISING_RECRUITMENT" });
  sql(`set session_replication_role = replica; insert into corp_recruitment_channel (firm_id, case_id, kind, where_posted, start_on, created_by) select firm_id, case_id, 'sample.channel', 'Sample board', current_date, 'seed:cs98b' from corp_job where case_id = '${F5}'`);
  const kept = sql(`select placed_step from corp_job where case_id = '${F5}'`);
  const reach = await api(TA, "PATCH", `/runtime/cases/${F5}/corporate/job`, { duties: "Sample duties, reached" });
  ok("CS-98b DW14 pass: the computed step reaching the placed step clears the mark (placed_step, by, at) at the next write; the step stays there",
    put5.status === 200 && kept === "ADVERTISING_RECRUITMENT" && reach.status === 200 && sql(`select coalesce(placed_step::text, '') || '|' || (placed_by is null) || '|' || current_step from corp_job where case_id = '${F5}'`) === "|true|ADVERTISING_RECRUITMENT", [put5.status, reach.status, reach.body?.placed]);
  const usd = await api(TA, "PATCH", `/runtime/cases/${F5}/corporate/job`, { wageCurrency: "USD" });
  const duties = await api(TA, "PATCH", `/runtime/cases/${F5}/corporate/job`, { duties: "Sample duties, USD" }), a5 = audits(F5);
  const empty = await api(TA, "PATCH", `/runtime/cases/${F5}/corporate/job`, {});
  ok("review r1 I2 pass: a PATCH that leaves out wageCurrency keeps the stored one (USD stays USD)", usd.status === 200 && duties.status === 200 && sql(`select wage_currency from corp_job where case_id = '${F5}'`) === "USD", [usd.status, duties.status]);
  ok("review r1 I2 fail: an empty PATCH → 400, nothing written", empty.status === 400 && audits(F5) === a5, empty.body);
  await api(TA, "PATCH", `/runtime/cases/${F5}/corporate/job`, { hourlyWageMinor: 2700 });   // below the prevailing wage: a CRITICAL is open
  const open5 = ((await api(TA, "GET", `/runtime/cases/${F5}/corporate/warnings`)).body?.warnings ?? []).filter((w: { passed: unknown }) => !w.passed) as { code: string; level: string }[];
  sql(`set session_replication_role = replica; update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'Sample: closed for the check' where id = '${F5}'`);
  const passes5 = sql(`select count(*) from corp_warning_pass where case_id = '${F5}'`);
  const onClosed = (await Promise.all(open5.map((w) => [api(TA, "POST", `/runtime/cases/${F5}/corporate/warnings/${w.code}/waive`, { reason: "Sample: on a closed file" }), api(TA, "POST", `/runtime/cases/${F5}/corporate/warnings/${w.code}/acknowledge`, {})]).flat()));
  ok("review r1 M2 fail: passing a warning on a closed file → 409 CLOSED, nothing written",
    open5.some((w) => w.level === "CRITICAL") && onClosed.every((x) => x.status === 409 && x.body?.code === "CLOSED") && sql(`select count(*) from corp_warning_pass where case_id = '${F5}'`) === passes5, [open5.map((w) => w.code), onClosed.map((x) => x.status)]);

  // ---------------------------------------------------------------------------------------------- DW16 every write recomputes
  // The registered corporate write routes are read from the controllers themselves (Nest's own metadata), so a new
  // write route with no recipe here fails; after each, every file's stored step equals a fresh computation.
  const routes = [CorporateClientController, CorporateFileController].flatMap((C) => {
    const base = Reflect.getMetadata(PATH_METADATA, C) as string;
    return Object.getOwnPropertyNames(C.prototype).filter((m) => m !== "constructor").map((m) => ({ m, h: (C.prototype as unknown as Record<string, unknown>)[m] as object }))
      .map(({ m, h }) => ({ m, method: RequestMethod[Reflect.getMetadata(METHOD_METADATA, h) as number], path: `${base}/${Reflect.getMetadata(PATH_METADATA, h) as string}`.replace(/\/+$/, "") }))
      .filter((x) => x.method !== "GET" && !(x.m === "propose"));   // the proposal is a read on POST (it writes nothing)
  });
  const target = (await openFile(job({ hourlyWageMinor: 2900, streamReason: "Sample: DW16 walk" }))).body?.case?.id as string;
  const RECIPES: Record<string, () => Promise<Res>> = {
    "POST api/runtime/clients/:id/corporate/locations": () => api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Walk", address: `${run} Walk Street`, province: SP }),
    "POST api/runtime/clients/:id/corporate/lmia-files": () => openFile(job()),
    "PATCH api/runtime/cases/:id/corporate/job": () => api(TA, "PATCH", `/runtime/cases/${target}/corporate/job`, { workforce: { total: 30, lowWage: 1 } }),
    "POST api/runtime/cases/:id/corporate/positions": () => api(TA, "POST", `/runtime/cases/${target}/corporate/positions`),
    "DELETE api/runtime/cases/:id/corporate/positions/:positionId": () => api(TA, "DELETE", `/runtime/cases/${target}/corporate/positions/${sql(`select id from corp_position where case_id = '${target}' order by sequence desc limit 1`)}`),
    "POST api/runtime/cases/:id/corporate/warnings/:code/waive": async () => { sql(`update corp_job set workforce_total = 10, workforce_low_wage = 5 where case_id = '${target}'`); return api(TA, "POST", `/runtime/cases/${target}/corporate/warnings/LOW_WAGE_CAP/waive`, { reason: "Sample: DW16 waive" }); },
    "POST api/runtime/cases/:id/corporate/warnings/:code/acknowledge": async () => { sql(`update corp_job set workforce_total = null, workforce_low_wage = null where case_id = '${target}'`); return api(TA, "POST", `/runtime/cases/${target}/corporate/warnings/WORKFORCE_FIGURES_MISSING/acknowledge`, {}); },
    "PUT api/runtime/cases/:id/corporate/step-override": () => api(TA, "PUT", `/runtime/cases/${target}/corporate/step-override`, { step: "ADVERTISING_RECRUITMENT" }),
    "DELETE api/runtime/cases/:id/corporate/step-override": () => api(TA, "DELETE", `/runtime/cases/${target}/corporate/step-override`),
  };
  const missing = routes.filter((x) => !RECIPES[`${x.method} ${x.path}`]);
  ok("CS-98b DW16 (setup): every registered corporate write route has a recipe in this walk (read from the controllers, not a list)", routes.length >= 9 && missing.length === 0, { routes: routes.map((x) => `${x.method} ${x.path}`), missing });
  // Fixtures written straight in SQL above (a submission, a wage) moved no step: brought up to date first, so the walk
  // starts from stored steps that each equal a fresh computation.
  for (const id of sql(`select case_id from corp_job j join runtime_case c on c.id = j.case_id where c.firm_id = '${FA}'`).split("\n").filter(Boolean)) await db.$transaction(async (tx) => recomputeStep(tx as never, id));
  const walked: unknown[] = [];
  let allEqual = true;
  for (const x of routes) {
    const res = await RECIPES[`${x.method} ${x.path}`]?.();
    const jobs = sql(`select case_id from corp_job j join runtime_case c on c.id = j.case_id where c.firm_id = '${FA}'`).split("\n").filter(Boolean);
    const diffs = (await Promise.all(jobs.map(fresh))).filter((s) => s && s.stored !== s.fresh);
    walked.push([x.method, x.path, res?.status, diffs.length]);
    if (!res || res.status >= 300 || diffs.length) allEqual = false;
  }
  ok("CS-98b DW16 pass: after every corporate write route, every file's stored current_step equals a fresh computation (the override's PUT among them)", allEqual, walked);
  sql(`update corp_job set placed_step = 'PREPARATION_QUALITY_CHECK', placed_by = 'staff:x', placed_at = now() where case_id = '${target}'`);
  const skipped = await fresh(target);
  ok("CS-98b DW16 fail: a write that sets the mark without recomputing (made here in SQL) leaves the stored step unequal to a fresh one, so the walk would catch it", skipped?.stored !== skipped?.fresh, skipped);
  sql(`update corp_job set placed_step = null, placed_by = null, placed_at = null where case_id = '${target}'`);

  // ---------------------------------------------------------------------------------------------- AG-17-18 the step
  sql(`set session_replication_role = replica; insert into corp_recruitment_channel (firm_id, case_id, kind, where_posted, start_on, created_by) select firm_id, case_id, 'sample.channel', 'Sample board', current_date, 'seed:cs98b' from corp_job where case_id = '${F1}'`);
  await api(TA, "POST", `/runtime/cases/${F1}/corporate/positions`);
  ok("AG-17-18 pass: before submission, a started recruitment item moves the file to Advertising & recruitment", sql(`select current_step from corp_job where case_id = '${F1}'`) === "ADVERTISING_RECRUITMENT");
  sql(`update corp_position set worker_party_id = null where case_id = '${F2}'`);
  ok("AG-17-18 fail: a submitted file reads Submitted, never a pre-submission step (F3 after a write)", await (async () => { await db.$transaction(async (tx) => recomputeStep(tx as never, F3)); return sql(`select current_step from corp_job where case_id = '${F3}'`) === "SUBMITTED"; })());

  // ---------------------------------------------------------------------------------------------- DW17 the summary
  const S = F2;
  sql(`set session_replication_role = replica; insert into corp_officer_contact (firm_id, case_id, at, by, channel, summary, respond_by, created_by) select firm_id, case_id, now(), 'Sample officer', 'phone', 'Sample', '2027-02-10', 'seed' from corp_job where case_id = '${S}';
    insert into corp_officer_contact (firm_id, case_id, at, by, channel, summary, respond_by, created_by) select firm_id, case_id, now(), 'Sample officer', 'phone', 'Sample', '2027-01-05', 'seed' from corp_job where case_id = '${S}';
    update corp_job set workforce_total = null, workforce_low_wage = null where case_id = '${S}'`);
  let s1 = await api(TA, "GET", `/runtime/cases/${S}/corporate/summary`);
  const steps = (s1.body?.steps ?? []).map((x: { step: string }) => x.step);
  ok("CS-98b DW17 pass: a step with no items is absent (Employer onboarding, Employer documents, Preparation & quality check); steps with items are listed in order",
    s1.status === 200 && !steps.includes("EMPLOYER_ONBOARDING") && !steps.includes("EMPLOYER_DOCUMENTS") && !steps.includes("PREPARATION_QUALITY_CHECK") && steps.join() === "SET_UP,ADVERTISING_RECRUITMENT,SUBMITTED,DECISION,WORKERS_PERMITS,COMPLIANCE" && s1.body?.currentStep === sql(`select current_step from corp_job where case_id = '${S}'`), steps);
  const setUp = () => s1.body?.steps?.find((x: { step: string }) => x.step === "SET_UP");
  const openSetUp = setUp()?.status;
  const nx = (s1.body?.whatsNext ?? []) as { key: string; owner: string; due: string | null }[];
  const mine = sql(`select count(*) from case_team_member where case_id = '${S}' and user_id = 'user-R' and ended_at is null`) === "1";
  ok("CS-98b DW17 pass: What's next lists the viewer's items first, ordered by due date (undated last), then the employer's",
    mine && nx.length >= 3 && nx[0].owner === "VIEWER" && nx[0].due === "2027-01-05" && nx[1].due === "2027-02-10" && nx.findIndex((x) => x.owner === "EMPLOYER") > nx.map((x) => x.owner).lastIndexOf("VIEWER") && nx.some((x) => x.key === "workforce" && x.owner === "EMPLOYER"), nx);
  await api(TA, "PATCH", `/runtime/cases/${S}/corporate/job`, { workforce: { total: 20, lowWage: 0 } });
  const open = ((await api(TA, "GET", `/runtime/cases/${S}/corporate/warnings`)).body?.warnings ?? []).filter((w: { passed: unknown }) => !w.passed);
  for (const w of open) await api(TA, "POST", `/runtime/cases/${S}/corporate/warnings/${w.code}/${w.level === "CRITICAL" ? "waive" : "acknowledge"}`, { reason: "Sample: passed with a reason" });
  s1 = await api(TA, "GET", `/runtime/cases/${S}/corporate/summary`);
  ok("CS-98b DW17 pass/fail: Set-up reads in progress while an item is open, and done once its items are done or passed with a reason",
    openSetUp === "IN_PROGRESS" && setUp()?.status === "DONE" && setUp()?.items?.every((i: { status: string }) => ["DONE", "PASSED", "NOT_APPLICABLE"].includes(i.status)), [openSetUp, setUp()]);
  const other = await api(TB, "GET", `/runtime/cases/${S}/corporate/summary`);
  ok("CS-98b DW17 fail: another firm's file → 404", other.status === 404, other.body);
} catch (e) {
  ok("the check ran to its end without an exception", false, String((e as { stderr?: string }).stderr ?? (e as Error)?.stack ?? e).slice(0, 1500));
} finally {
  const failed = summary();
  await app.close();
  process.exit(failed ? 1 : 0);
}
