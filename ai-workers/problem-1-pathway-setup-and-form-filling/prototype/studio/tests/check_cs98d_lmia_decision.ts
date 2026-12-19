// CS-98d (R1.98; BACKLOG CS-98d; brief night/briefs/2026-12-19-2.md): submit an LMIA file, record its decision, withdraw
// and close it, API only. Each acceptance line of the row has a pass and a fail; part 1 holds submit and sign-off, the
// decision with positions approved ≤ requested, Withdraw after a decision, the 403 without agent/case:record-decision,
// `case.closed` once with reason DECISION or WITHDRAWAL, and a Closed file lapsing its open positions. Part 2 holds officer
// contact (AG-17-37), the "no channel posted" MAJOR (AG-17-38), the validity clock and its reminder firing once at its
// lead time on a fixed clock (AG-17-40; FakeClock, fakeJobs, fakeNotifications), and Re-apply as a linked new file
// (AG-17-41). The validity row carries a made-up citation at example.invalid so the "cited" path runs.
// On an isolated copy, through an in-process app on the copy's database, as tests/check_cs98c_recruitment.ts: PF-4's local
// sign-in and guard, the case firm door, the Runtime, the corporate feature and the case's own close routes. The rule
// tables are test fixtures (Sample, made-up codes), never an immigration value. No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh rt_cs98d 4694 start && tsx studio/tests/check_cs98d_lmia_decision.ts 4694 xr_studio_rt_cs98d
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4694), DBN = process.argv[3] ?? "xr_studio_rt_cs98d";
if (PORT === 4400 || DBN === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
process.env.DATABASE_URL = `postgresql://xr_studio@127.0.0.1:54329/${DBN}`;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
const { call: copyCall, sql } = client(PORT, DBN);
const { ok, summary } = recorder();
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
const closeFeature = (await import("../api/src/features/case-close.ts")).default;
const feature = (await import("../api/src/features/case-corporate.ts")).default;
const { factsOf } = await import("../api/src/case-delivery/corporate/summary.ts");
const { stepOf } = await import("../api/src/case-delivery/corporate/step.ts");
const { CaseClose } = await import("../api/src/case-close.ts");
const { CorporateAfter, ValidityReminders, VALIDITY_JOB } = await import("../api/src/case-delivery/corporate/after.ts");
const { addMonths, validityOf } = await import("../api/src/case-delivery/corporate/after-checks.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { fakeNotifications } = await import("../ports/notifications.ts");
const { fakeFeeOffers } = await import("../ports/client-money.ts");
const { clientMoneyFeeOfferPortContract } = await import("../ports/contracts/client-money-fee-offer-port.contract.ts");
const { runContract } = await import("../ports/contracts/contract.ts");

const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const local = new LocalIdentity("cs98d-check-signing-key-0123456789abcdef", () => clock.now());
@Module({ controllers: [PlatformIdentityController, ...feature.controllers, ...closeFeature.controllers] as never[], providers: [Db, Workspace, Audit, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
  ...door.providers, { provide: Programs, useValue: { startableMissing: async () => [] } }, Runtime, { provide: FO_PERSON_PORT, useValue: foPersonPort }, ...(feature.providers as never[]), ...closeFeature.providers] as never[] }) class TestApp {}
const app = await NestFactory.create(TestApp, { logger: process.env.CS98D_LOG ? ["error"] : false, abortOnError: false });
await app.listen(0, "127.0.0.1");
const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api`;
app.get(Runtime).useEntitlements(fakeEntitlements());
const db = app.get(Db);
type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- responses read loosely, as in the other checks
const api = async (token: string | null, method: string, path: string, body?: unknown): Promise<Res> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: unknown = t; try { j = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: j };
};

try {
  await seedSampleFirms(db);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`);
  const W = await app.get(Workspace).id();
  const tokenOf = async (firmKey: string, actorId: string) => { const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${actorId}: ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const TA = await tokenOf("sample-firm", "user-R"), TO = await tokenOf("sample-firm", "user-O"), TB = await tokenOf("sample-solo", "user-S");

  // ---------------------------------------------------------------------------------------------- fixtures (Sample)
  const run = Date.now().toString(36), SP = `sp${run}`, K = `cs98d-${run}-hi`;
  const S = { applies_to: [K], effective_from: "2020-01-01", source_ref: "Sample" };
  const RULES = [{ key: `cs98d.${run}`, label: "CS-98d fixture rules (Sample)", sha256: "0".repeat(64),
    wage_thresholds: [{ ...S, region: SP, hourly_cents: 3000, currency: "CAD" }], prevailing_wages: [{ ...S, occupation: "occ.one", region: SP, hourly_cents: 2800 }],
    advertising: [], validity: [], restrictions: [], reference_lists: [{ ...S, list: "REGION", code: SP, label: `Sample ${SP}`, flags: null }] }];
  const pw = crypto.randomUUID(), pr = crypto.randomUUID(), HI = crypto.randomUUID();
  sql(`set session_replication_role = replica;
    insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by) values ('${pw}', '${W}', 'cs98d-${run}-pw', 'PATHWAY', 'Sample corporate (CS-98d)', 'CORPORATE', 'seed'), ('${pr}', '${W}', 'cs98d-${run}-pr', 'PROGRAM', 'Sample LMIA', null, 'seed');
    update program_def set parent_node_key = 'cs98d-${run}-pw' where id = '${pr}';
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${HI}', '${W}', '${pr}', '${K}', 'Sample high', '[]', 'seed');
    insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis, pack_version_id)
      select gen_random_uuid(), r.workspace_id, '${HI}', 1, r.status, jsonb_set(r.snapshot::jsonb, '{corporate_rules}', '${JSON.stringify(RULES).replace(/'/g, "''")}'::jsonb), r.sha256, r.summary, r.author_id, r.submitter_id, r.approver_id, r.basis, r.pack_version_id
      from config_release r where r.combination_id = '${VV}' and r.version = (select max(version) from config_release where combination_id = '${VV}')`);
  const name = `Sample Employer D ${run}`;
  const co = ins(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values (gen_random_uuid(), '${FA}', '${name}', lower('${name}'), 'seed:cs98d', now()) returning id`);
  sql(`set session_replication_role = replica; insert into fo_conflict_check (id, firm_id, party_kind, company_id, searched_name, result, checked_by) values (gen_random_uuid(), '${FA}', 'COMPANY', '${co}', '${name}', 'NO_CONFLICT', (select id from platform_staff where firm_id = '${FA}' order by created_at limit 1))`);
  const CA = ins(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_company_id, fo_link_pending)
    values (gen_random_uuid(), '${W}', 'sample-firm', '${FA}', (select coalesce(max(client_number), 0) + 1 from case_client where firm_id = '${FA}'), '${name}', 'COMPANY', 'seed:cs98d', '${co}', false) returning id`);
  const L = (await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Head office", address: `1 Sample Street ${run}`, province: SP })).body?.location?.id;
  let seq = 0;
  const open = async (positions = 4) => (await api(TA, "POST", `/runtime/clients/${CA}/corporate/lmia-files`, { combinationId: HI, locationId: L, occupationRef: "occ.one", hourlyWageMinor: 3100 + seq++, hoursPerWeek: 40,
    overtimeRule: "Sample: time and a half after 44 hours", duties: `Sample duties ${seq}`, expectedStart: "2027-06-01", durationMonths: 12, positionsRequested: positions, clientActor: "user-P", workforce: { total: 20, lowWage: 1 } })).body?.case?.id as string;
  const D = (c: string) => `/runtime/cases/${c}/corporate`;
  const positions = (c: string) => sql(`select status || ':' || coalesce(worker_party_id::text, '-') from corp_position where case_id = '${c}' order by sequence`).split("\n").filter(Boolean);
  const ids = (c: string) => sql(`select id from corp_position where case_id = '${c}' order by sequence`).split("\n").filter(Boolean);
  const count = (q: string) => Number(sql(q));
  const closedEvents = (c: string) => sql(`select payload->>'reason' from module_event where type = 'case.closed' and subject_id = '${c}' order by seq`).split("\n").filter(Boolean);
  const audits = (c: string, action: string) => count(`select count(*) from audit_event where entity_key = '${c}' and action = '${action}'`);
  const stepStored = async (c: string) => { const f = await factsOf(db, c); return f && f.job.currentStep === stepOf(f).step ? f.job.currentStep : `MISMATCH ${f?.job.currentStep}`; };
  // "today" one UTC day back, so it is never after the firm's own day in any zone (the decision refuses a date after it).
  const today = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10), yesterday = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const submit = (c: string, t = TA, b: Record<string, unknown> = {}) => api(t, "POST", `${D(c)}/submission`, { submittedOn: yesterday, applicationNumber: `SAMPLE-${run}`, confirmWithoutSignOff: true, ...b });
  const F = await open(), G = await open(), H = await open(), J = await open(), Kf = await open(), R2 = await open(), R3 = await open(), R4 = await open();
  ok("setup: a Sample corporate combination with fixture rules, a company client, five LMIA files of 4 positions each (201)", [F, G, H, J, Kf].every(Boolean) && positions(F).length === 4, [F, G, H, J, Kf]);

  // ---------------------------------------------------------------------------------------------- submit with sign-off (AG-17-36, AG17-D46)
  let r = await api(TA, "POST", `${D(F)}/submission`, { submittedOn: yesterday, applicationNumber: `SAMPLE-${run}` });
  ok("AG17-D46 fail: Submit on a file with no sign-off and no confirmation → 409 SIGN_OFF_MISSING with the one question; nothing recorded",
    r.status === 409 && r.body?.code === "SIGN_OFF_MISSING" && r.body?.confirm?.field === "confirmWithoutSignOff" && count(`select count(*) from filing_record where case_id = '${F}'`) === 0, r.body);
  r = await submit(F, TO);
  ok("AG-17-36 fail: a Case Officer (no agent/case:submit) → 403, nothing recorded", r.status === 403 && count(`select count(*) from filing_record where case_id = '${F}'`) === 0, r.status);
  r = await submit(F, TA, { submittedOn: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10) });
  ok("AG-17-36 fail: a submission date after today → 422 SUBMITTED_IN_FUTURE", r.status === 422 && r.body?.code === "SUBMITTED_IN_FUTURE", r.body);
  r = await submit(F);
  ok("AG-17-36 / AG17-D46 pass: with the one confirmation → 201, the case's filing record written on one filing, the step Submitted, one audit line with no application number",
    r.status === 201 && r.body?.submission?.withoutSignOff === true && r.body?.step === "SUBMITTED" && count(`select count(*) from filing_record where case_id = '${F}'`) === 1 && await stepStored(F) === "SUBMITTED"
      && audits(F, "lmia_file.submitted") === 1 && !sql(`select summary || detail::text from audit_event where entity_key = '${F}' and action = 'lmia_file.submitted'`).includes(`SAMPLE-${run}`), r.body);
  r = await submit(F);
  ok("AG-17-36 fail: a second Submit → 409 ALREADY_SUBMITTED, still one record", r.status === 409 && r.body?.code === "ALREADY_SUBMITTED" && count(`select count(*) from filing_record where case_id = '${F}'`) === 1, r.body);
  r = await submit(G, TB);
  ok("firm B's staff on firm A's file → 404, never 403", r.status === 404, r.status);
  r = await api(TB, "POST", `${D(F)}/decision`, { outcome: "REFUSED", decidedOn: yesterday });
  ok("CS-W3 census pair: firm B's staff recording a decision on firm A's submitted file → 404, nothing written", r.status === 404 && count(`select count(*) from case_decision where case_id = '${F}'`) === 0, r.status);

  // ---------------------------------------------------------------------------------------------- the decision (AG-17-39, BR-9)
  r = await api(TA, "POST", `${D(G)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 4 });
  ok("AG-7-33 rule 2 fail: a decision before the submission → 409 NOT_SUBMITTED", r.status === 409 && r.body?.code === "NOT_SUBMITTED", r.body);
  r = await api(TA, "POST", `${D(F)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 5 });
  ok("CS-98d fail (approving 5 of 4 → refused): 422 MORE_THAN_REQUESTED in plain words; positions and decisions unchanged",
    r.status === 422 && r.body?.code === "MORE_THAN_REQUESTED" && /requested 4/.test(r.body?.detail) && positions(F).every((p) => p.startsWith("REQUESTED:")) && count(`select count(*) from case_decision where case_id = '${F}'`) === 0, r.body);
  r = await api(TA, "POST", `${D(F)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 3 });
  ok("AG-17-39 fail: 3 of 4 approved without choosing the one \"Not approved\" → 422 CHOOSE_NOT_APPROVED (staff choose; never picked for them)", r.status === 422 && r.body?.code === "CHOOSE_NOT_APPROVED", r.body);
  const pf = ids(F);
  r = await api(TO, "POST", `${D(F)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 3, notApprovedPositionIds: [pf[1]] });
  ok("CS-98d fail (a role without agent/case:record-decision → 403): the Case Officer is refused, nothing recorded", r.status === 403 && count(`select count(*) from case_decision where case_id = '${F}'`) === 0, r.status);
  r = await api(TA, "POST", `${D(F)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 3, notApprovedPositionIds: [pf[1]], idempotencyKey: `k-${run}` });
  ok("CS-98d pass (approving 3 of 4 → 3 APPROVED and 1 NOT_APPROVED): the chosen position Not approved, positions_approved 3, one case_decision row on the file's filing, one audit line, the step Decision",
    r.status === 201 && JSON.stringify(positions(F)) === JSON.stringify(["APPROVED:-", "NOT_APPROVED:-", "APPROVED:-", "APPROVED:-"]) && r.body?.positionsApproved === 3
      && sql(`select positions_approved from corp_job where case_id = '${F}'`) === "3" && count(`select count(*) from case_decision where case_id = '${F}' and kind = 'DECISION' and filing_id is not null`) === 1
      && audits(F, "lmia_file.decision.recorded") === 1 && await stepStored(F) === "DECISION" && sql(`select status from runtime_case where id = '${F}'`) === "OPEN", [r.body, positions(F)]);
  r = await api(TA, "POST", `${D(F)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 3, notApprovedPositionIds: [pf[1]], idempotencyKey: `k-${run}` });
  ok("STANDARDS §4: the same request with the same key again → the first decision (replayed), no second row", r.body?.replayed === true && count(`select count(*) from case_decision where case_id = '${F}'`) === 1, r.body);
  r = await api(TA, "POST", `${D(F)}/decision`, { outcome: "REFUSED", decidedOn: today });
  ok("a second decision on a decided file → 409 ALREADY_DECIDED in plain words, still one row", r.status === 409 && r.body?.code === "ALREADY_DECIDED" && count(`select count(*) from case_decision where case_id = '${F}'`) === 1, r.body);
  const filingF = sql(`select filing_id from filing_record where case_id = '${F}'`);
  r = await api(TA, "POST", `/runtime/cases/${F}/decisions`, { filingId: filingF, outcome: "REFUSED", decidedOn: today });
  ok("the case's general decision route on an LMIA file → 409 USE_LMIA_DECISION (it cannot mark positions), nothing written", r.status === 409 && r.body?.code === "USE_LMIA_DECISION" && count(`select count(*) from case_decision where case_id = '${F}'`) === 1, r.body);

  // ---------------------------------------------------------------------------------------------- Withdraw (AG-17-89) and case.closed once
  r = await api(TA, "POST", `/runtime/cases/${F}/withdraw`, { reason: "Sample: the employer stopped", withdrawnOn: today });
  ok("CS-98d fail (Withdraw after a decision → refused): 409 HAS_DECISION, the file open, no case.closed", r.status === 409 && r.body?.code === "HAS_DECISION" && sql(`select status from runtime_case where id = '${F}'`) === "OPEN" && closedEvents(F).length === 0, r.body);
  r = await api(TO, "POST", `/runtime/cases/${H}/withdraw`, { reason: "Sample: the employer stopped", withdrawnOn: today });
  ok("AG-17-89 fail: Withdraw by a Case Officer (no agent/case:record-decision) → 403", r.status === 403 && sql(`select status from runtime_case where id = '${H}'`) === "OPEN", r.status);
  // A worker named on one of H's positions before filing (§6.B Requested with worker).
  const party = sql(`select id from party where firm_id = '${FA}' order by created_at limit 1`), ph = ids(H);
  sql(`update corp_position set status = 'REQUESTED_WITH_WORKER', worker_party_id = '${party}' where id = '${ph[0]}'`);
  r = await api(TA, "POST", `/runtime/cases/${H}/withdraw`, { reason: "Sample: the employer stopped", withdrawnOn: today });
  ok("AG-17-89 / AG-17-85 pass: Withdraw before submission and decision → 200, the file Closed; every Requested position Not approved and the named worker unlinked; the step Closed",
    r.status === 200 && sql(`select status from runtime_case where id = '${H}'`) === "CLOSED" && positions(H).every((p) => p === "NOT_APPROVED:-") && await stepStored(H) === "CLOSED", [r.body, positions(H)]);
  ok("CS-98d pass (case.closed written once with reason WITHDRAWAL)", JSON.stringify(closedEvents(H)) === JSON.stringify(["WITHDRAWAL"]), closedEvents(H));
  r = await api(TA, "POST", `/runtime/cases/${H}/withdraw`, { reason: "Sample: again", withdrawnOn: today });
  ok("CS-98d fail (case.closed not written twice): a second Withdraw → 409, still one case.closed", r.status === 409 && closedEvents(H).length === 1, [r.body, closedEvents(H)]);

  // ---------------------------------------------------------------------------------------------- a Closed file lapses open positions (AG-17-86)
  r = await api(TA, "POST", `/runtime/cases/${F}/close`, { reason: "Sample: after-decision work done" });
  ok("AG-17-86 pass: closing the decided file → its approved positions with no worker's case become Lapsed, the Not approved one stays, the step Closed",
    r.status === 200 && JSON.stringify(positions(F)) === JSON.stringify(["LAPSED:-", "NOT_APPROVED:-", "LAPSED:-", "LAPSED:-"]) && await stepStored(F) === "CLOSED", [r.body, positions(F)]);
  ok("CS-98d pass (case.closed written once with reason DECISION)", JSON.stringify(closedEvents(F)) === JSON.stringify(["DECISION"]), closedEvents(F));
  r = await api(TA, "POST", `/runtime/cases/${F}/close`, { reason: "Sample: again" });
  ok("CS-98d fail (case.closed not written twice): a second close → 409 CASE_CLOSED, still one case.closed", r.status === 409 && r.body?.code === "CASE_CLOSED" && closedEvents(F).length === 1, [r.body, closedEvents(F)]);
  r = await api(TA, "POST", `/runtime/cases/${G}/close`, { reason: "Sample: too early" });
  ok("AG-17-86 fail: an open file with no decision cannot be closed (withdraw it instead): 409 NOT_DECIDED, its positions unchanged", r.status === 409 && r.body?.code === "NOT_DECIDED" && positions(G).every((p) => p === "REQUESTED:-"), r.body);

  // ---------------------------------------------------------------------------------------------- refusal (AG-17-85) and a named worker approved (§6.B)
  await submit(J);
  r = await api(TA, "POST", `${D(J)}/decision`, { outcome: "REFUSED", decidedOn: today, positionsApproved: 2 });
  ok("AG-17-39 fail: a refusal that names positions approved → 422 REFUSAL_HAS_POSITIONS", r.status === 422 && r.body?.code === "REFUSAL_HAS_POSITIONS", r.body);
  sql(`update corp_position set status = 'REQUESTED_WITH_WORKER', worker_party_id = '${party}' where id = '${ids(J)[2]}'`);
  r = await api(TA, "POST", `${D(J)}/decision`, { outcome: "REFUSED", decidedOn: today });
  ok("AG-17-85 pass: a refusal → every Requested position Not approved, the named worker unlinked, positions_approved 0, the file still open",
    r.status === 201 && positions(J).every((p) => p === "NOT_APPROVED:-") && sql(`select positions_approved from corp_job where case_id = '${J}'`) === "0" && sql(`select status from runtime_case where id = '${J}'`) === "OPEN", [r.body, positions(J)]);
  await submit(G);
  const pg = ids(G);
  sql(`update corp_position set status = 'REQUESTED_WITH_WORKER', worker_party_id = '${party}' where id = '${pg[0]}'`);
  r = await api(TA, "POST", `${D(G)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 4, notApprovedPositionIds: [pg[0]] });
  ok("AG-17-39 fail: all 4 approved yet one marked Not approved → 422 CHOOSE_NOT_APPROVED", r.status === 422 && r.body?.code === "CHOOSE_NOT_APPROVED", r.body);
  r = await api(TA, "POST", `${D(G)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 4 });
  ok("§6.B pass: all 4 approved → the position with a worker named before filing becomes Worker assigned (worker kept), the others Approved",
    r.status === 201 && JSON.stringify(positions(G)) === JSON.stringify([`WORKER_ASSIGNED:${party}`, "APPROVED:-", "APPROVED:-", "APPROVED:-"]), positions(G));

  // ---------------------------------------------------------------------------------------------- two decisions at the same moment
  await submit(Kf);
  const both = await Promise.all([api(TA, "POST", `${D(Kf)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 4 }), api(TA, "POST", `${D(Kf)}/decision`, { outcome: "REFUSED", decidedOn: today })]);
  const st = both.map((x) => x.status).sort();
  ok("brief: two decisions at the same moment → one wins (201), the other 409 ALREADY_DECIDED in plain words; one decision row",
    JSON.stringify(st) === JSON.stringify([201, 409]) && both.some((x) => x.body?.code === "ALREADY_DECIDED" && /already has a decision/.test(x.body?.detail)) && count(`select count(*) from case_decision where case_id = '${Kf}'`) === 1, both.map((x) => [x.status, x.body?.code]));

  // ---------------------------------------------------------------------------------------------- review r1 I1, break M1: a withdraw holding the lock
  // The case's own withdraw is held for 1.5 s inside its transaction (its beforeCommit seam); the decision or the submit
  // sent meanwhile waits for the row and must then see the file Closed.
  const cc = app.get(CaseClose), hold = () => Object.assign(cc, { beforeCommit: () => new Promise((res) => setTimeout(res, 1500)) }), release = () => { delete (cc as unknown as { beforeCommit?: unknown }).beforeCommit; };
  await submit(R2);
  hold();
  const wd = api(TA, "POST", `/runtime/cases/${R2}/withdraw`, { reason: "Sample: the employer stopped", withdrawnOn: today });
  await new Promise((res) => setTimeout(res, 400));
  const dc = await api(TA, "POST", `${D(R2)}/decision`, { outcome: "REFUSED", decidedOn: today });
  const w2 = await wd;
  release();
  ok("review r1 I1 / break M1 pass: the withdraw that held the lock succeeds (200), the file Closed with one case.closed WITHDRAWAL", w2.status === 200 && sql(`select status from runtime_case where id = '${R2}'`) === "CLOSED" && JSON.stringify(closedEvents(R2)) === JSON.stringify(["WITHDRAWAL"]), w2.status);
  ok("review r1 I1 / break M1 fail: the decision sent meanwhile → 409 CASE_CLOSED after the wait, no decision row written", dc.status === 409 && dc.body?.code === "CASE_CLOSED" && count(`select count(*) from case_decision where case_id = '${R2}' and kind = 'DECISION'`) === 0, dc.body);
  hold();
  const wd3 = api(TA, "POST", `/runtime/cases/${R3}/withdraw`, { reason: "Sample: the employer stopped", withdrawnOn: today });
  await new Promise((res) => setTimeout(res, 400));
  const sb = await submit(R3);
  const w3 = await wd3;
  release();
  ok("break M1 fail: a submit sent while a withdraw holds the lock → 409 CASE_CLOSED, no filing or record written on the closed file",
    w3.status === 200 && sb.status === 409 && sb.body?.code === "CASE_CLOSED" && count(`select count(*) from filing where case_id = '${R3}'`) === 0 && count(`select count(*) from filing_record where case_id = '${R3}'`) === 0, [w3.status, sb.body]);

  // ---------------------------------------------------------------------------------------------- review r1 I2: the general panel offers no LMIA decision
  r = await api(TA, "GET", `/runtime/cases/${Kf}/decisions`);
  const vJ = await api(TA, "GET", `/runtime/cases/${J}/decisions`);
  ok("review r1 I2 pass: the case's general Decision panel reads the LMIA file (200) but offers no decision on it (can.decide empty), as its route refuses", r.status === 200 && Array.isArray(r.body?.can?.decide) && r.body.can.decide.length === 0 && vJ.body?.can?.decide?.length === 0, r.body?.can);
  r = await api(TA, "POST", `/runtime/cases/${R2}/reopen`, { reason: "Sample: reopened" });
  const sub2 = await submit(R2);
  const vR2 = await api(TA, "GET", `/runtime/cases/${R2}/decisions`);
  ok("review r1 I2 pass (review r2 N3: the label): even with a submitted filing on an open LMIA file (reopened, submitted), the general panel lists no filing to decide", r.status === 200 && sub2.status === 409 && vR2.body?.can?.decide?.length === 0 && vR2.body?.filings?.some((x: { submitted: boolean }) => x.submitted), [sub2.body?.code, vR2.body?.can]);

  // ---------------------------------------------------------------------------------------------- break S4, C1; review N1, N2
  const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  r = await api(TA, "POST", `${D(R2)}/decision`, { outcome: "REFUSED", decidedOn: tomorrow });
  ok("break S4 fail: a decision dated after today → 422 DECIDED_IN_FUTURE", r.status === 422 && r.body?.code === "DECIDED_IN_FUTURE", r.body);
  r = await api(TA, "GET", `${D(R2)}/decision`);
  ok("review r1 N1 pass: a withdrawn file reopened may be withdrawn again (can.withdraw true, one withdrawal so far)", r.body?.can?.withdraw === true && r.body?.withdrawals === 1, r.body?.can);
  r = await api(TA, "POST", `${D(R2)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 1 });
  ok("review r1 N2 fail: on a reopened file whose positions were all set Not approved, approving 1 → 422 naming 0 of 4 requested positions waiting (never \"requested 0\")",
    r.status === 422 && r.body?.code === "MORE_THAN_REQUESTED" && /only 0 of this file's 4 requested/.test(r.body?.detail) && !/requested 0/.test(r.body?.detail), r.body);
  await submit(R4);
  const p4 = ids(R4);
  r = await api(TA, "POST", `${D(R4)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 3, notApprovedPositionIds: [p4[3].toUpperCase()] });
  ok("break C1 pass: a position id in upper case is the same position (201, the fourth Not approved)", r.status === 201 && positions(R4)[3] === "NOT_APPROVED:-", [r.status, r.body?.code]);

  // ---------------------------------------------------------------------------------------------- the read
  r = await api(TA, "GET", `${D(G)}/decision`);
  ok("GET …/corporate/decision: the submission (without sign-off), the decision with 4 approved and what the file allows now (no second decision, no withdraw)",
    r.status === 200 && r.body?.submission?.withoutSignOff === true && r.body?.decision?.positionsApproved === 4 && r.body?.can?.decide === false && r.body?.can?.withdraw === false && r.body?.sample === true, r.body);
  r = await api(TB, "GET", `${D(G)}/decision`);
  ok("GET …/corporate/decision: firm B → 404", r.status === 404, r.status);

  // ================================================================================================ part 2 (after submission)
  // A second fixture stream: a required channel kind that stays posted until the decision (Sample) and a cited validity row
  // (made-up citation: a test fixture, never an official value) of 9 months with reminders 30 and 7 days before the end.
  const K2 = `cs98d-${run}-hi2`, HI2 = crypto.randomUUID(), pr2 = crypto.randomUUID();
  const CITED = { url: "https://example.invalid/cs98d-test-fixture", page: "1", quote: "Test fixture, not an official value.", date: "2026-12-19" };
  const S2 = { applies_to: [K2], effective_from: "2020-01-01", source_ref: "Sample" };
  const RULES2 = [{ key: `cs98d2.${run}`, label: "CS-98d part 2 fixture rules (Sample)", sha256: "0".repeat(64),
    wage_thresholds: [{ ...S2, region: SP, hourly_cents: 3000, currency: "CAD" }], prevailing_wages: [{ ...S2, occupation: "occ.one", region: SP, hourly_cents: 2800 }],
    advertising: [{ ...S2, channel_requirement: "REQUIRED", channel_kind: "hw.bank", min_consecutive_days: 28, window_days: 90, stays_active_until_decision: true }],
    validity: [{ ...S2, source_ref: CITED, length: 9, unit: "MONTHS", reminder_days: [30, 7] }], restrictions: [],
    reference_lists: [{ ...S2, list: "REGION", code: SP, label: `Sample ${SP}`, flags: null }, { ...S2, list: "CHANNEL_KIND", code: "hw.bank", label: "Sample job bank", flags: { stream: "high_wage" } },
      { ...S2, list: "REFUSAL_ROOT_CAUSE", code: "rc.wage", label: "Sample: wage below the prevailing wage", flags: null }, { ...S2, list: "REFUSAL_ROOT_CAUSE", code: "rc.ads", label: "Sample: advertising not enough", flags: null }] }];
  sql(`set session_replication_role = replica;
    insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by, parent_node_key) values ('${pr2}', '${W}', 'cs98d-${run}-pr2', 'PROGRAM', 'Sample LMIA 2', null, 'seed', 'cs98d-${run}-pw');
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${HI2}', '${W}', '${pr2}', '${K2}', 'Sample high 2', '[]', 'seed');
    insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis, pack_version_id)
      select gen_random_uuid(), r.workspace_id, '${HI2}', 1, r.status, jsonb_set(r.snapshot::jsonb, '{corporate_rules}', '${JSON.stringify(RULES2).replace(/'/g, "''")}'::jsonb), r.sha256, r.summary, r.author_id, r.submitter_id, r.approver_id, r.basis, r.pack_version_id
      from config_release r where r.combination_id = '${VV}' and r.version = (select max(version) from config_release where combination_id = '${VV}')`);
  const open2 = async () => (await api(TA, "POST", `/runtime/clients/${CA}/corporate/lmia-files`, { combinationId: HI2, locationId: L, occupationRef: "occ.one", hourlyWageMinor: 3100 + seq++, hoursPerWeek: 40, streamReason: "Sample: the fixture stream",
    overtimeRule: "Sample: time and a half after 44 hours", duties: `Sample duties ${seq}`, expectedStart: "2027-06-01", durationMonths: 12, positionsRequested: 2, clientActor: "user-P", workforce: { total: 20, lowWage: 1 } })).body?.case?.id as string;
  const M1 = await open2(), M2 = await open2();
  ok("part 2 setup: two LMIA files on a second fixture stream (a channel that stays posted until the decision; a cited validity row)", !!M1 && !!M2, [M1, M2]);
  const after = (c: string, t = TA) => api(t, "GET", `${D(c)}/after`);
  const channel = (c: string, startOn: string, endOn: string | null) => sql(`insert into corp_recruitment_channel (firm_id, case_id, kind, where_posted, start_on, end_on, created_by) values ('${FA}', '${c}', 'hw.bank', 'Sample job board', '${startOn}', ${endOn ? `'${endOn}'` : "null"}, 'seed:cs98d')`);
  const longAgo = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10), weekAgo = new Date(Date.now() - 8 * 86_400_000).toISOString().slice(0, 10);

  // ---------------------------------------------------------------------------------------------- officer contact (AG-17-37)
  const contact = (c: string, t = TA, b: Record<string, unknown> = {}) => api(t, "POST", `${D(c)}/officer-contacts`, { on: today, by: "Sample officer", channel: "Phone", summary: "Sample: asked for the recruitment proof", respondBy: tomorrow, ...b });
  r = await contact(M1);
  ok("AG-17-37 fail: officer contact before the submission → 409 NOT_SUBMITTED, nothing logged", r.status === 409 && r.body?.code === "NOT_SUBMITTED" && count(`select count(*) from corp_officer_contact where case_id = '${M1}'`) === 0, r.body);
  channel(M1, longAgo, weekAgo);   // advertising that ended a week ago
  let v = await after(M1);
  ok("AG-17-38 fail twin: before the submission the \"no channel posted\" MAJOR is not raised", v.status === 200 && v.body?.warnings?.length === 0, v.body?.warnings);
  await submit(M1); await submit(M2);
  r = await contact(M1, TO);
  ok("AG-17-37 fail: a Case Officer (no agent/case:submit) → 403, nothing logged", r.status === 403 && count(`select count(*) from corp_officer_contact where case_id = '${M1}'`) === 0, r.status);
  r = await contact(M1, TA, { on: today, respondBy: yesterday });
  ok("AG-17-37 fail: a response deadline before the contact date → 422 RESPOND_BY_BEFORE_CONTACT", r.status === 422 && r.body?.code === "RESPOND_BY_BEFORE_CONTACT", r.body);
  r = await contact(M1, TB);
  ok("AG-17-37 fail: firm B's staff on firm A's file → 404, nothing logged", r.status === 404 && count(`select count(*) from corp_officer_contact where case_id = '${M1}'`) === 0, r.status);
  r = await contact(M1);
  const sm = await api(TA, "GET", `${D(M1)}/summary`);
  const officerItem = sm.body?.steps?.find((x: { step: string }) => x.step === "SUBMITTED")?.items?.find((i: { key: string }) => i.key.startsWith("officer:"));
  ok("AG-17-37 pass: the contact is logged (201) with its deadline; the summary shows \"Answer the officer\" due that day; one audit line without the contact's words",
    r.status === 201 && r.body?.contact?.respondBy === tomorrow && officerItem?.due === tomorrow && officerItem?.status === "IN_PROGRESS" && audits(M1, "lmia_file.officer_contact.logged") === 1
      && !sql(`select summary || detail::text from audit_event where entity_key = '${M1}' and action = 'lmia_file.officer_contact.logged'`).includes("recruitment proof"), [r.body, officerItem]);

  // ---------------------------------------------------------------------------------------------- no channel posted after submission (AG-17-38)
  v = await after(M1);
  const ws = v.body?.warnings ?? [];
  const setupItem = sm.body?.steps?.find((x: { step: string }) => x.step === "SET_UP")?.items?.find((i: { key: string }) => i.key === "warnings");
  ok("AG-17-38 pass (warning raised): submitted, undecided, the required channel ended → one MAJOR NO_CHANNEL_ACTIVE naming hw.bank, listed under Submitted, not Set-up",
    ws.length === 1 && ws[0].code === "NO_CHANNEL_ACTIVE" && ws[0].level === "MAJOR" && /hw\.bank/.test(ws[0].message) && !/NO_CHANNEL_ACTIVE/.test(setupItem?.reason ?? "")
      && sm.body?.steps?.find((x: { step: string }) => x.step === "SUBMITTED")?.items?.some((i: { key: string; status: string }) => i.key === "advertising_kept" && i.status === "IN_PROGRESS"), [ws, setupItem]);
  channel(M1, weekAgo, null);   // posted again, no end date
  v = await after(M1);
  ok("AG-17-38 fail (no warning when posted): with the channel posted again the MAJOR is gone", v.body?.warnings?.length === 0, v.body?.warnings);
  channel(M2, longAgo, weekAgo);
  // Review p2 I1 (I2, I3c): an acknowledgement holds on a later read while the lapse lasts; a new lapse is a new warning.
  let nw = (await after(M2)).body?.warnings ?? [];
  r = await api(TA, "POST", `${D(M2)}/warnings/NO_CHANNEL_ACTIVE/acknowledge`, {});
  const nwb = (await after(M2)).body?.warnings ?? [];
  ok("review p2 I2 pass: the MAJOR is acknowledged in one click (200) and stays passed on a later read while the same lapse lasts",
    nw.length === 1 && !nw[0].passed && r.status === 200 && nwb.length === 1 && !!nwb[0].passed && nwb[0].fingerprint === nw[0].fingerprint, [nw, r.status, nwb]);
  channel(M2, weekAgo, null);
  const back = (await after(M2)).body?.warnings ?? [];
  sql(`update corp_recruitment_channel set end_on = '${yesterday}' where case_id = '${M2}' and end_on is null`);
  nw = (await after(M2)).body?.warnings ?? [];
  ok("review p2 I2 fail: posted again and then ended again, the warning is open again (a new lapse, never covered by the old acknowledgement)",
    back.length === 0 && nw.length === 1 && !nw[0].passed && nw[0].fingerprint !== nwb[0].fingerprint, [back, nw]);

  // ---------------------------------------------------------------------------------------------- validity clock and its reminder (AG-17-40)
  const fixed = new FakeClock(new Date());
  const vjobs = fakeJobs(fixed), notes = fakeNotifications({ now: () => fixed.now() });
  const vr = new ValidityReminders({ db: db as never, jobs: vjobs, notifications: notes as never, clock: fixed });
  await vr.register();
  app.get(CorporateAfter).reminders = vr;
  v = await after(M1);
  ok("AG-17-40 fail twin: before the decision the validity clock has not started", v.body?.validity?.state === "NOT_STARTED" && v.body?.validity?.endsOn === null, v.body?.validity);
  r = await api(TA, "POST", `${D(M1)}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 2 });
  v = await after(M1);
  const keys = vjobs.jobs.filter((j) => j.name === VALIDITY_JOB && j.key.includes(M1));
  const ends = addMonths(today, 9);
  ok(`AG-17-40 pass: approved on ${today} → valid until ${ends} (9 months, the cited row), reminders 30 and 7 days before, two keyed jobs`,
    r.status === 201 && v.body?.validity?.state === "RUNNING" && v.body?.validity?.endsOn === ends && v.body?.validity?.sample === false && JSON.stringify(v.body?.validity?.reminders?.map((x: { daysBefore: number }) => x.daysBefore)) === "[30,7]"
      && keys.length === 2 && keys.every((k) => k.key.includes(`:${ends}:`)), [v.body?.validity, keys.map((k) => k.key)]);
  ok("AG-17-40 fail: the closing warning does not stay once decided (no NO_CHANNEL_ACTIVE after the decision)", v.body?.warnings?.length === 0, v.body?.warnings);
  r = await api(TA, "GET", `${D(G)}/after`);
  ok("AG-17-40 fail: a stream whose release has no validity rule reads \"not known\" and arms no job", r.body?.validity?.state === "NOT_KNOWN" && /not known/i.test(r.body?.validity?.words) && !vjobs.jobs.some((j) => j.key.includes(G)), r.body?.validity);
  const sampleClock = validityOf([{ ...RULES2[0], validity: [{ ...S2, length: 9, unit: "MONTHS", reminder_days: [30, 7] }] }] as never, K2, today, today);
  ok("review p2 I3a fail: a Sample validity row gives the end date but arms no reminder (P-412 F13 (b)), and says so",
    sampleClock.state === "RUNNING" && sampleClock.endsOn === addMonths(today, 9) && sampleClock.sample === true && sampleClock.reminders.length === 0 && /Sample rule: no reminder/.test(sampleClock.words), sampleClock);
  const team = sql(`select count(*) from case_team_member t join platform_staff s on s.actor_id = t.user_id and s.firm_id = '${FA}' where t.case_id = '${M1}' and t.ended_at is null and t.role in ('OFFICER', 'LEAD_REPRESENTATIVE')`);
  const first = keys.sort((a, b) => a.runAt.getTime() - b.runAt.getTime())[0];
  const n0 = notes.sent().length;
  await fixed.set(new Date(first.runAt.getTime() - 60_000));
  await vjobs.runDue();
  const early = notes.sent().length - n0;
  await fixed.set(first.runAt);
  await vjobs.runDue();
  const told = notes.sent().slice(n0);
  ok("AG-17-40 pass (reminder fires once at the lead time, fixed clock): nothing a minute before; at the 30-day lead time the officer and lead representative are told once each (kind case-milestone-deadline, item the file)",
    early === 0 && Number(team) >= 1 && told.length === Number(team) && told.every((n) => n.kind === "case-milestone-deadline" && n.item.kind === "case" && n.item.id === M1) && vjobs.jobs.find((j) => j.key === first.key)?.status === "done", { early, team, told });
  const FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  ok("CS-W3 (review p2 I1) fail: the same reminder job carrying firm B's id tells nobody", !!FB && (await vr.run({ ...vjobs.jobs.find((j) => j.key === first.key)!, firmId: FB })) === 0, FB);
  const again = await vr.sync(M1);
  ok("AG-17-40 fail (never twice): syncing again queues no job for a key already used", again.length === 0 && vjobs.jobs.filter((j) => j.key === first.key).length === 1, again);
  r = await api(TA, "POST", `/runtime/cases/${M1}/close`, { reason: "Sample: work done" });
  const second = keys.find((k) => k.key !== first.key)!;
  const n1 = notes.sent().length;
  await fixed.set(second.runAt);
  await vjobs.runDue();
  // The fake port updates a person's record for the same item in place, so the handler's own count is read too.
  const told2 = await vr.run(vjobs.jobs.find((j) => j.key === second.key)!);
  ok("AG-17-40 fail (a closed file is not reminded): after the close the 7-day reminder tells nobody", r.status === 200 && told2 === 0 && notes.sent().length === n1 && vjobs.jobs.find((j) => j.key === second.key)?.status === "done", { close: r.status, told2 });

  // ---------------------------------------------------------------------------------------------- Re-apply (AG-17-41)
  r = await api(TA, "POST", `${D(R4)}/reapply`, { copyFromPrevious: true });
  ok("AG-17-41 fail: Re-apply on an approved file → 409 NOT_REAPPLICABLE, nothing opened", r.status === 409 && r.body?.code === "NOT_REAPPLICABLE", r.body);
  r = await api(TA, "POST", `${D(J)}/reapply`, { copyFromPrevious: false });
  ok("AG-17-41 fail: without Copy and without the job → 422 JOB_REQUIRED", r.status === 422 && r.body?.code === "JOB_REQUIRED", r.body);
  r = await api(TB, "POST", `${D(J)}/reapply`, { copyFromPrevious: true });
  ok("AG-17-41 fail: firm B's staff on firm A's refused file → 404", r.status === 404, r.status);
  const casesBefore = count(`select count(*) from runtime_case where client_id = '${CA}'`);
  r = await api(TA, "POST", `${D(J)}/reapply`, { copyFromPrevious: true, idempotencyKey: `reapply-${run}-1` });
  const N = r.body?.case?.id as string;
  ok("AG-17-41 pass (re-apply creates a new file linked to the earlier one): 201, a new LMIA file with J's job copied (occupation, wage, 4 Requested positions), no channel copied, one REAPPLICATION_OF link to J, one audit line",
    r.status === 201 && !!N && N !== J && r.body?.reapplicationOf?.caseId === J && sql(`select hourly_wage_minor || ':' || occupation_ref || ':' || positions_requested from corp_job where case_id = '${N}'`) === sql(`select hourly_wage_minor || ':' || occupation_ref || ':' || positions_requested from corp_job where case_id = '${J}'`)
      && positions(N).every((p) => p === "REQUESTED:-") && positions(N).length === 4 && count(`select count(*) from corp_recruitment_channel where case_id = '${N}'`) === 0
      && count(`select count(*) from corp_case_link where from_case_id = '${N}' and to_case_id = '${J}' and kind = 'REAPPLICATION_OF'`) === 1 && audits(N, "lmia_file.reapplied") === 1 && count(`select count(*) from runtime_case where client_id = '${CA}'`) === casesBefore + 1, [r.status, r.body?.code, N]);
  r = await api(TA, "POST", `${D(J)}/reapply`, { copyFromPrevious: true, idempotencyKey: `reapply-${run}-1` });
  ok("AG-17-41 fail (never two files from one request): the same Re-apply again with its key answers the same new file, still one link and one new case",
    r.status < 300 && r.body?.case?.id === N && count(`select count(*) from corp_case_link where to_case_id = '${J}' and kind = 'REAPPLICATION_OF'`) === 1 && count(`select count(*) from runtime_case where client_id = '${CA}'`) === casesBefore + 1, [r.status, r.body?.case?.id]);
  // Review p2 I3b: a crash between the opening and the link; the retry answers the same new file and links it once.
  const svcA = app.get(CorporateAfter);
  let calls = 0;
  Object.assign(svcA, { beforeCommit: async () => { if (++calls === 2) throw new Error("test: crash before the link commits"); } });
  const crashed = await api(TA, "POST", `${D(H)}/reapply`, { copyFromPrevious: true });
  delete (svcA as unknown as { beforeCommit?: unknown }).beforeCommit;
  const orphan = sql(`select id from runtime_case where client_id = '${CA}' and id not in (select from_case_id from corp_case_link) order by created_at desc limit 1`);
  const linksH0 = count(`select count(*) from corp_case_link where to_case_id = '${H}'`);
  r = await api(TA, "POST", `${D(H)}/reapply`, { copyFromPrevious: true });
  ok("review p2 I3b pass: after a crash before the link (500, the new file opened, no link), the retry answers that same file and writes one link",
    crashed.status === 500 && linksH0 === 0 && r.status < 300 && r.body?.case?.id === orphan && count(`select count(*) from corp_case_link where to_case_id = '${H}' and kind = 'REAPPLICATION_OF'`) === 1, [crashed.status, linksH0, r.status, r.body?.case?.id, orphan]);
  // Review p2 r2 I1: a keyless repeat while J's re-application is open answers it (a retry after a lost answer)...
  const before2 = count(`select count(*) from runtime_case where client_id = '${CA}'`);
  r = await api(TA, "POST", `${D(J)}/reapply`, { copyFromPrevious: true });
  ok("review p2 r2 I1 fail (never a second live file): a keyless Re-apply from J while its re-application is open answers that file, one link, no new case",
    r.status < 300 && r.body?.case?.id === N && r.body?.created === false && count(`select count(*) from corp_case_link where to_case_id = '${J}' and kind = 'REAPPLICATION_OF'`) === 1 && count(`select count(*) from runtime_case where client_id = '${CA}'`) === before2, [r.status, r.body?.case?.id]);
  // ...and once that file is withdrawn, a later Re-apply opens another (review p2 N1).
  const wN = await api(TA, "POST", `/runtime/cases/${N}/withdraw`, { reason: "Sample: re-application withdrawn", withdrawnOn: today });
  r = await api(TA, "POST", `${D(J)}/reapply`, { copyFromPrevious: true });
  ok("review p2 N1 pass: after J's re-application was withdrawn, a later Re-apply from J opens a second new file, two links to J",
    wN.status === 200 && r.status === 201 && r.body?.case?.id !== N && count(`select count(*) from corp_case_link where to_case_id = '${J}' and kind = 'REAPPLICATION_OF'`) === 2 && count(`select count(*) from runtime_case where client_id = '${CA}'`) === before2 + 1, [wN.status, r.status, r.body?.case?.id]);
  r = await api(TA, "POST", `${D(J)}/reapply`, { copyFromPrevious: true, idempotencyKey: `reapply-${run}-1`, job: { hourlyWageMinor: 9999 } });
  ok("break p2 S3 fail: the same key with other job details while J's re-application is open → 409 REAPPLICATION_OPEN, never the open file silently", r.status === 409 && r.body?.code === "REAPPLICATION_OPEN", r.body);
  const nJob = sql(`select hourly_wage_minor from corp_job where case_id = '${N}'`);
  r = await api(TA, "POST", `${D(H)}/reapply`, { copyFromPrevious: true, idempotencyKey: `reapply-${run}-1` });
  ok("fresh I1 fail: J's key sent on a Re-apply from H never answers J's re-application N, and N gets no link to H",
    r.status < 300 && r.body?.case?.id !== N && count(`select count(*) from corp_case_link where from_case_id = '${N}'`) === 1 && sql(`select hourly_wage_minor from corp_job where case_id = '${N}'`) === nJob, [r.status, r.body?.case?.id]);
  // Fresh I2: refused, reopened, closed again → Re-apply is allowed (only an OPEN reopened file is refused).
  const Rz = await open();
  await submit(Rz);
  await api(TA, "POST", `${D(Rz)}/decision`, { outcome: "REFUSED", decidedOn: today });
  await api(TA, "POST", `/runtime/cases/${Rz}/close`, { reason: "Sample: refused" });
  await api(TA, "POST", `/runtime/cases/${Rz}/reopen`, { reason: "Sample: reopened" });
  const rzOpen = await api(TA, "POST", `${D(Rz)}/reapply`, { copyFromPrevious: true });
  const rzClose = await api(TA, "POST", `/runtime/cases/${Rz}/close`, { reason: "Sample: closed again" });
  r = await api(TA, "POST", `${D(Rz)}/reapply`, { copyFromPrevious: true });
  ok("fresh I2 pass: a refused file reopened is refused while open (409), and once closed again Re-apply opens a linked file (201)",
    rzOpen.status === 409 && rzClose.status === 200 && r.status === 201 && count(`select count(*) from corp_case_link where to_case_id = '${Rz}' and kind = 'REAPPLICATION_OF'`) === 1, [rzOpen.status, rzClose.status, r.status, r.body?.code]);
  r = await api(TA, "POST", `${D(R2)}/reapply`, { copyFromPrevious: true });
  ok("break p2 S2 fail: a withdrawn file that was reopened (live again) → 409 NOT_REAPPLICABLE, nothing opened", r.status === 409 && r.body?.code === "NOT_REAPPLICABLE" && /reopened/.test(r.body?.detail), r.body);
  await fixed.set(new Date());   // back to today (the reminder checks above moved the clock months ahead)
  r = await api(TA, "POST", `${D(M2.toUpperCase())}/decision`, { outcome: "APPROVED", decidedOn: today, positionsApproved: 2 });
  ok("break p2 S1 pass: an approval sent with the file's id in upper case arms its reminders under the stored id",
    r.status === 201 && vjobs.jobs.filter((j) => j.name === VALIDITY_JOB && j.key.includes(M2)).length === 2 && !vjobs.jobs.some((j) => j.key.includes(M2.toUpperCase())), vjobs.jobs.filter((j) => j.key.toLowerCase().includes(M2)).map((j) => j.key));
  v = await after(J);
  const vN = await after(N);
  ok("AG-17-41 pass: each file's read names the other (re-applied as / re-application of); the withdrawn files H and N may be re-applied from too",
    v.body?.reapply?.reappliedAs?.includes(N) && vN.body?.reapply?.reapplicationOf?.includes(J) && (await after(H)).body?.reapply?.can === true && vN.body?.reapply?.can === true, [v.body?.reapply, vN.body?.reapply]);

  // ---------------------------------------------------------------------------------------------- refusal root cause (AG-17-41; Lead 21's answer 3)
  const M3 = await open2();
  await submit(M3);
  r = await api(TA, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.wage" });
  ok("AG-17-41 fail: a root cause on a file with no decision → 409 NOT_REFUSED, nothing stored", r.status === 409 && r.body?.code === "NOT_REFUSED" && sql(`select coalesce(refusal_root_cause_ref, '-') from corp_job where case_id = '${M3}'`) === "-", r.body);
  r = await api(TA, "PUT", `${D(M2)}/refusal-root-cause`, { code: "rc.wage" });
  ok("AG-17-41 fail: a root cause on an approved file → 409 NOT_REFUSED", r.status === 409 && r.body?.code === "NOT_REFUSED", r.body);
  await api(TA, "POST", `${D(M3)}/decision`, { outcome: "REFUSED", decidedOn: today, note: "Sample: the officer's reasons" });
  r = await api(TA, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.unknown" });
  ok("AG-17-41 fail: a code not on the release's REFUSAL_ROOT_CAUSE list → 422 UNKNOWN_ROOT_CAUSE, nothing stored", r.status === 422 && r.body?.code === "UNKNOWN_ROOT_CAUSE" && sql(`select coalesce(refusal_root_cause_ref, '-') from corp_job where case_id = '${M3}'`) === "-", r.body);
  r = await api(TO, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.wage" });
  ok("AG-17-41 fail: a Case Officer (no agent/case:record-decision) → 403", r.status === 403, r.status);
  r = await api(TB, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.wage" });
  ok("AG-17-41 fail: firm B → 404, nothing stored", r.status === 404 && sql(`select coalesce(refusal_root_cause_ref, '-') from corp_job where case_id = '${M3}'`) === "-", r.status);
  r = await api(TA, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.wage" });
  v = await after(M3);
  ok("AG-17-41 pass: on the refused file the root cause is recorded (200), stored on corp_job, read with its label and the list's choices; one audit line",
    r.status === 200 && sql(`select refusal_root_cause_ref from corp_job where case_id = '${M3}'`) === "rc.wage" && v.body?.refusal?.rootCause?.label === "Sample: wage below the prevailing wage"
      && v.body?.refusal?.choices?.length === 2 && v.body?.can?.recordRootCause === true && audits(M3, "lmia_file.refusal_root_cause.recorded") === 1, [r.body, v.body?.refusal]);
  r = await api(TA, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.wage" });
  ok("break p2 R3-m2 pass: the same code again changes nothing: 200, no second audit line", r.status === 200 && r.body?.rootCause?.code === "rc.wage" && audits(M3, "lmia_file.refusal_root_cause.recorded") === 1, r.body);
  v = await after(J);
  r = await api(TA, "PUT", `${D(J)}/refusal-root-cause`, { code: "rc.wage" });
  ok("break p2 R3-m5 fail: an open refused file whose release has no root-cause list does not offer the action, and a code is 422",
    sql(`select status from runtime_case where id = '${J}'`) === "OPEN" && v.body?.refusal?.choices?.length === 0 && v.body?.can?.recordRootCause === false && r.status === 422 && r.body?.code === "UNKNOWN_ROOT_CAUSE", [v.body?.refusal, v.body?.can, r.body]);
  r = await api(TA, "PUT", `${D(M3)}/refusal-root-cause`, { code: null });
  ok("AG-17-41 pass: it is optional: null clears it (200)", r.status === 200 && sql(`select coalesce(refusal_root_cause_ref, '-') from corp_job where case_id = '${M3}'`) === "-", r.body);

  // ---------------------------------------------------------------------------------------------- the processing fee (AG-17-42; Lead 21's answers 1, 2)
  v = await after(M3);
  ok("AG-17-42 (option c): the fee reads per position, amount \"not known\" (no amount typed in code), and \"Not on an invoice\" while no client-money adapter is bound",
    v.body?.fee?.basis === "per_position" && v.body?.fee?.positions === 2 && v.body?.fee?.amountMinor === null && /not known/.test(v.body?.fee?.words) && v.body?.fee?.invoice?.onInvoice === false && /Not on an invoice/.test(v.body?.fee?.invoice?.words), v.body?.fee);
  const svcF = app.get(CorporateAfter);
  svcF.feeOffers = fakeFeeOffers([{ firmId: FA, companyId: co }]);
  v = await after(M3);
  ok("AG-17-42: with an offer port bound and no amount known, nothing is offered and the file says so (never a success that did not happen)",
    v.body?.fee?.invoice?.onInvoice === false && /Not offered: the amount is not known/.test(v.body?.fee?.invoice?.words) && (svcF.feeOffers as ReturnType<typeof fakeFeeOffers>).lines.length === 0, v.body?.fee);
  svcF.feeOffers = null;
  await runContract(clientMoneyFeeOfferPortContract, "fakeFeeOffers", () => ({ port: fakeFeeOffers([{ firmId: FA, companyId: co }]), firmId: FA, otherFirmId: FB, companyId: co, caseId: M3 }), ok);

  // fresh review p2 round 2, I1: the closed-file refusal, proved (after the fee block, which reads M3 open)
  await api(TA, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.wage" });
  const nAud = audits(M3, "lmia_file.refusal_root_cause.recorded");
  r = await api(TA, "POST", `/runtime/cases/${M3}/close`, { reason: "Sample: refused, file done" });
  const rc = await api(TA, "PUT", `${D(M3)}/refusal-root-cause`, { code: "rc.ads" });
  v = await after(M3);
  ok("AG-17-41 fail: a closed refused file → 409 CASE_CLOSED, the stored cause unchanged, no new audit line, and the view offers no action",
    r.status === 200 && rc.status === 409 && rc.body?.code === "CASE_CLOSED" && sql(`select refusal_root_cause_ref from corp_job where case_id = '${M3}'`) === "rc.wage"
      && audits(M3, "lmia_file.refusal_root_cause.recorded") === nAud && v.body?.can?.recordRootCause === false, [r.status, rc.body, v.body?.can]);
} catch (e) {
  ok("the check ran to its end without an exception", false, String((e as { stderr?: string }).stderr ?? (e as Error)?.stack ?? e).slice(0, 1500));
} finally {
  const failed = summary();
  await app.close();
  process.exit(failed ? 1 : 0);
}
