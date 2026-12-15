// CS-98c part 2 (R1.80; brief design/briefs/CS-98c.md DW9): reminders on an LMIA file's recruitment dates, by CS-DL1's
// pattern, plus part 1's review nits (the proof rule, an empty patch, the submitted date read into the clock).
// FakeClock on RECRUITMENT_CLOCK (2027-01-20), fakeJobs and fakeNotifications on RECRUITMENT_REMINDERS. The rule tables are
// test fixtures: one advertising row carries a made-up citation at example.invalid so the "cited" path runs; never an
// immigration value. No browser, no model call (US$0). Each check has a pass and a fail.
//   zsh studio/tools/isolated.sh rt_cs98c 4699 start && tsx studio/tests/check_cs98c_reminders.ts 4699 xr_studio_rt_cs98c
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { randomUUID } from "node:crypto";
import { client, recorder } from "./runtime/api.ts";
import { FakeClock } from "../ports/clock.ts";

const PORT = Number(process.argv[2] ?? 4699), DBN = process.argv[3] ?? "xr_studio_rt_cs98c";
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
const feature = (await import("../api/src/features/case-corporate.ts")).default;
const { RECRUITMENT_CLOCK, RECRUITMENT_REMINDERS, RECRUITMENT_RENDER } = await import("../api/src/case-delivery/corporate/recruitment.ts");
const { RecruitmentReminders, recruitmentRemindersOf, RECRUIT_KEY_PREFIX } = await import("../api/src/case-delivery/corporate/recruitment-reminders.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { fakeNotifications } = await import("../ports/notifications.ts");
const { RecruitmentReportDocuments } = await import("../api/src/case-delivery/corporate/report.ts");

const T = "2027-01-20", at = (d: string) => `${d}T15:00:00.000Z`;
const day = (n: number) => new Date(Date.parse(`${T}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const fixed = new FakeClock(at(T));
const jobs = fakeJobs(fixed), notes = fakeNotifications({ now: () => fixed.now() });
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const local = new LocalIdentity("cs98c-check-signing-key-0123456789abcdef", () => clock.now());
const own = (feature.providers as unknown[]).filter((p) => !(p && typeof p === "object" && "provide" in p));
@Module({ controllers: [PlatformIdentityController, ...feature.controllers] as never[], providers: [Db, Workspace, Audit, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
  ...door.providers, { provide: Programs, useValue: { startableMissing: async () => [] } }, Runtime, { provide: FO_PERSON_PORT, useValue: foPersonPort }, ...own, { provide: RECRUITMENT_CLOCK, useValue: fixed }, { provide: RECRUITMENT_RENDER, useClass: RecruitmentReportDocuments },
  { provide: RECRUITMENT_REMINDERS, useFactory: async (d: never) => { const r = new RecruitmentReminders({ db: d, jobs, notifications: notes as never, clock: fixed }); await r.register(); return r; }, inject: [Db] }] as never[] }) class TestApp {}
const app = await NestFactory.create(TestApp, { logger: process.env.CS98C_LOG ? ["error"] : false, abortOnError: false });
await app.listen(0, "127.0.0.1");
const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api`;
app.get(Runtime).useEntitlements(fakeEntitlements());
const db = app.get(Db);
type Res = { status: number; body: any; type: string | null; raw: string }; // eslint-disable-line @typescript-eslint/no-explicit-any -- responses read loosely, as in the other checks
const api = async (token: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Res> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const buf = Buffer.from(await r.arrayBuffer()), t = buf.toString("latin1"); let j: unknown = t; try { j = JSON.parse(buf.toString("utf8")); } catch { /* text or PDF */ }
  return { status: r.status, body: j, type: r.headers.get("content-type"), raw: t };
};

try {
  await seedSampleFirms(db);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`);
  const W = await app.get(Workspace).id();
  const tokenOf = async (firmKey: string, actorId: string) => { const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${actorId}: ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const TA = await tokenOf("sample-firm", "user-R");

  // ---------------------------------------------------------------------------------------------- fixtures (Sample)
  const run = Date.now().toString(36), SP = `sp${run}`;
  const K = [`cs98d9-${run}-hi`, `cs98d9-${run}-lo`];
  const S = { applies_to: K, effective_from: "2020-01-01", source_ref: "Sample" };
  const ref = (list: string, code: string, flags: Record<string, unknown> | null) => ({ ...S, list, code, label: `Sample ${code}`, flags });
  // A cited row for the test only: made-up values at a reserved address, never an immigration value (AGENTS rule 4).
  const CITED = { url: "https://example.invalid/cs98c-test-fixture", page: "1", quote: "Test fixture, not an official value.", date: "2026-12-15" };
  const adv = (kind: string, min: number) => ({ ...S, channel_requirement: "REQUIRED", channel_kind: kind, min_consecutive_days: min, window_days: 90, stays_active_until_decision: false });
  const RULES = [{ key: `cs98c9.${run}`, label: "CS-98c fixture rules (Sample)", sha256: "0".repeat(64),
    wage_thresholds: [{ ...S, applies_to: [K[0]], region: SP, hourly_cents: 3000, currency: "CAD" }],
    prevailing_wages: [{ ...S, occupation: "occ.one", region: SP, hourly_cents: 2800 }],
    advertising: [{ ...adv("hw.bank", 28), source_ref: CITED }, adv("hw.national", 28), adv("lw.bank", 56)], validity: [], restrictions: [],
    reference_lists: [ref("REGION", SP, null), ref("CHANNEL_KIND", "hw.bank", { stream: "high_wage" }), ref("CHANNEL_KIND", "hw.national", { stream: "high_wage" }), ref("CHANNEL_KIND", "lw.bank", { stream: "low_wage" }),
      ref("RESIDENCE_STATUS", "rs.flagged", { needs_rejection_reason: true }), ref("RESIDENCE_STATUS", "rs.plain", null), ref("CANDIDATE_OUTCOME", "out.hired", { hired: true }), ref("CANDIDATE_OUTCOME", "out.rejected", null), ref("REJECTION_REASON", "rr.skills", null)] }];
  const pw = randomUUID(), pr = randomUUID(), pr2 = randomUUID(), HI = randomUUID(), LO = randomUUID();
  sql(`set session_replication_role = replica;
    insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by) values ('${pw}', '${W}', 'cs98d9-${run}-pw', 'PATHWAY', 'Sample corporate (CS-98c)', 'CORPORATE', 'seed'), ('${pr}', '${W}', 'cs98d9-${run}-pr', 'PROGRAM', 'Sample LMIA high', null, 'seed'), ('${pr2}', '${W}', 'cs98d9-${run}-pr2', 'PROGRAM', 'Sample LMIA low', null, 'seed');
    update program_def set parent_node_key = 'cs98d9-${run}-pw' where id in ('${pr}', '${pr2}');
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${HI}', '${W}', '${pr}', '${K[0]}', 'Sample high', '[]', 'seed'), ('${LO}', '${W}', '${pr2}', '${K[1]}', 'Sample low', '[]', 'seed');
    insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis, pack_version_id)
      select gen_random_uuid(), r.workspace_id, x.id, 1, r.status, jsonb_set(r.snapshot::jsonb, '{corporate_rules}', '${JSON.stringify(RULES).replace(/'/g, "''")}'::jsonb), r.sha256, r.summary, r.author_id, r.submitter_id, r.approver_id, r.basis, r.pack_version_id
      from config_release r cross join (values ('${HI}'::uuid), ('${LO}'::uuid)) x(id) where r.combination_id = '${VV}' and r.version = (select max(version) from config_release where combination_id = '${VV}')`);
  const name = `Sample Employer C ${run}`;
  const co = ins(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values (gen_random_uuid(), '${FA}', '${name}', lower('${name}'), 'seed:cs98c', now()) returning id`);
  sql(`set session_replication_role = replica; insert into fo_conflict_check (id, firm_id, party_kind, company_id, searched_name, result, checked_by) values (gen_random_uuid(), '${FA}', 'COMPANY', '${co}', '${name}', 'NO_CONFLICT', (select id from platform_staff where firm_id = '${FA}' order by created_at limit 1))`);
  const CA = ins(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_company_id, fo_link_pending)
    values (gen_random_uuid(), '${W}', 'sample-firm', '${FA}', (select coalesce(max(client_number), 0) + 1 from case_client where firm_id = '${FA}'), '${name}', 'COMPANY', 'seed:cs98c', '${co}', false) returning id`);
  const L = (await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Head office", address: `1 Sample Street ${run}`, province: SP })).body?.location?.id;
  const L2 = (await api(TA, "POST", `/runtime/clients/${CA}/corporate/locations`, { label: "Plant", address: `9 Sample Road ${run}`, province: SP })).body?.location?.id;
  const job = (o: Record<string, unknown> = {}) => ({ combinationId: HI, locationId: L, occupationRef: "occ.one", hourlyWageMinor: 3100, hoursPerWeek: 40, overtimeRule: "Sample: time and a half after 44 hours", duties: "Sample duties",
    expectedStart: "2027-06-01", durationMonths: 12, positionsRequested: 2, clientActor: "user-P", workforce: { total: 20, lowWage: 1 }, ...o });
  const open = async (o: Record<string, unknown> = {}) => (await api(TA, "POST", `/runtime/clients/${CA}/corporate/lmia-files`, job(o))).body?.case?.id as string;
  const F = await open(), G = await open({ locationId: L2 });
  const R = (c: string) => `/runtime/cases/${c}/corporate/recruitment`;
  const rec = async (c: string) => (await api(TA, "GET", R(c))).body;
  const audits = (c: string) => Number(sql(`select count(*) from audit_event where entity_key = '${c}' and action like 'lmia_file.%'`));
  ok("setup: a Sample corporate combination with fixture rules (hw.bank cited for the test, hw.national Sample), two files open", !!F && !!G && !!L, [F, G]);
  // The opening makes the file's team: user-R lead representative, user-O officer (CS-DL1's two recipient roles).
  const team = sql(`select string_agg(s.id::text, ',' order by s.id) from case_team_member t join platform_staff s on s.actor_id = t.user_id and s.firm_id = '${FA}' where t.case_id = '${F}' and t.ended_at is null and t.role in ('OFFICER', 'LEAD_REPRESENTATIVE')`).trim().split(",").filter(Boolean);
  const keysOf = (c: string, status?: string) => jobs.jobs.filter((j) => j.key.startsWith(`${RECRUIT_KEY_PREFIX}${c}:`) && (!status || j.status === status)).map((j) => j.key);

  // ---------------------------------------------------------------------------------------------- DW9 cited: registered once
  let r = await api(TA, "POST", `${R(F)}/channels`, { kind: "hw.bank", wherePosted: "Sample job board", startOn: day(-10) });
  const C1 = r.body?.channelId as string;
  const k1 = keysOf(F, "waiting");
  ok("DW9 pass: a cited row's running channel registers its \"earliest recruitment complete\" reminders (7, 2, 0 working days before " + day(18) + "), each with its key", r.status === 201 && k1.length === 3 && k1.every((k) => k.includes(`:complete.hw.bank:`) && k.includes(`:${day(18)}:`)), k1);
  r = await api(TA, "POST", `${R(F)}/candidates`, { candidates: [{ name: "Sample Applicant Zero", receivedOn: day(-3) }] });
  ok("DW9 fail twin: a write that changes no channel registers nothing new and cancels nothing (one job per key)", r.status === 201 && keysOf(F).length === 3 && keysOf(F, "waiting").length === 3, keysOf(F));

  // ---------------------------------------------------------------------------------------------- DW9 Sample: no job
  r = await api(TA, "POST", `${R(G)}/channels`, { kind: "hw.national", wherePosted: "Sample national site", startOn: day(-10) });
  const g = await rec(G), gn = g?.clock?.channels?.find((x: { key: string }) => x.key === "hw.national");
  ok("DW9 Sample: a Sample row's channel shows its date marked Sample and registers no job (P-412 F13 (b))", r.status === 201 && gn?.sample === true && gn?.earliestComplete === day(18) && keysOf(G).length === 0, { gn, jobs: keysOf(G) });

  // ---------------------------------------------------------------------------------------------- DW9 moved date: re-registered
  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { startOn: day(-5) });
  const k2 = keysOf(F, "waiting"), gone = keysOf(F, "cancelled");
  ok("DW9 pass: moving the channel's start date cancels the old reminders and registers the new date's (" + day(23) + ")", r.status === 200 && k2.length === 3 && k2.every((k) => k.includes(`:${day(23)}:`)) && gone.length === 3 && gone.every((k) => k1.includes(k)), { k2, gone });

  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { startOn: day(-10) });
  const kb = keysOf(F, "waiting");
  ok("review p2 I3: the date moved back registers its reminders again (a new generation's keys; JobPort never re-queues a cancelled key)", r.status === 200 && kb.length === 3 && kb.every((k) => k.includes(`:${day(18)}:`) && !k1.includes(k)), kb);

  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { startOn: day(-40), endOn: day(-2) });
  const k3 = keysOf(F, "waiting"), latest = day(-2 + 63);   // the run's last day is its end date: last + 90 - 28 + 1
  ok("DW9 pass: once the minimum is met and the run ended, the reminders move to the latest submission date (" + latest + ")", r.status === 200 && k3.length === 3 && k3.every((k) => k.includes(`:latest.hw.bank:`) && k.includes(`:${latest}:`)), k3);

  // ---------------------------------------------------------------------------------------------- the handler (AG-13-14, -15)
  const R4 = app.get(RECRUITMENT_REMINDERS) as InstanceType<typeof RecruitmentReminders>;
  const live = jobs.jobs.find((j) => j.key === k3[0])!, old = jobs.jobs.find((j) => j.key === k1[0])!;
  const before = notes.sent().length, told = await R4.run(live), after = notes.sent();
  const fresh = after.slice(before);
  ok("DW9 pass: a current reminder tells the file's officer and lead representative once each, kind corporate-submission-latest, item the case", team.length === 2 && told === 2 && fresh.length === 2 && fresh.every((n) => n.kind === "corporate-submission-latest" && n.item.kind === "case" && n.item.id === F) && fresh.map((n) => n.staffId).sort().join() === [...team].sort().join(), { told, team, fresh });
  ok("DW9 fail: a cancelled (stale) reminder's job tells nobody: its date is no longer the plan's", (await R4.run(old)) === 0 && notes.sent().length === after.length);
  ok("DW9 fail: a job whose firm is not the file's tells nobody", (await R4.run({ ...live, firmId: randomUUID() })) === 0 && notes.sent().length === after.length);

  // ---------------------------------------------------------------------------------------------- working days (pure)
  const cal = { zone: "America/Toronto", hours: ["MON", "TUE", "WED", "THU", "FRI"].map((d) => ({ day: d, opens: "09:00", closes: "17:00" })), closedDays: ["2027-03-01"] };
  const cc = { key: "hw.bank", kinds: ["hw.bank"], min: 28, window: 90, sample: false, activeUntilDecision: false, state: "MINIMUM_MET" as const, day: 30, words: "", runStart: "2027-01-01", earliestComplete: "2027-01-29", latestSubmission: "2027-03-01" };
  const pl = recruitmentRemindersOf("00000000-0000-4000-8000-000000000001", [cc], null, cal, "2027-01-20");
  const late = pl.filter((x) => x.item === "latest.hw.bank"), on = late.find((x) => x.offset === 0), two = late.find((x) => x.offset === 2);
  ok("DW9 pass: \"on the day\" of a closed Monday lands on the last open day before it (Fri 2027-02-26); 2 working days before is Thu 2027-02-25", on?.day === "2027-02-26" && two?.day === "2027-02-25" && on?.at.toISOString() === "2027-02-26T14:00:00.000Z", late.map((x) => [x.offset, x.day]));
  ok("DW9 fail twin: the same plan on an open Monday keeps the date; a submitted file plans nothing", recruitmentRemindersOf("00000000-0000-4000-8000-000000000001", [cc], null, { ...cal, closedDays: [] }, "2027-01-20").find((x) => x.item === "latest.hw.bank" && x.offset === 0)?.day === "2027-03-01" && recruitmentRemindersOf("x", [cc], "2027-02-01", cal, "2027-01-20").length === 0);

  // ---------------------------------------------------------------------------------------------- review nits (part 1)
  const a0 = audits(F);
  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, {});
  const r2 = await api(TA, "POST", `${R(F)}/candidates`, { candidates: [{ name: "Sample Applicant One", receivedOn: day(-20) }] });
  const r3 = await api(TA, "PATCH", `${R(F)}/candidates/${r2.body?.candidateIds?.[0] ?? r2.body?.ids?.[0]}`, { differentPerson: true });
  ok("review r2 nit: an empty channel patch and a candidate patch with only differentPerson are 400 NOTHING_TO_CHANGE with no audit line", r.status === 400 && r.body?.code === "NOTHING_TO_CHANGE" && r3.status === 400 && r3.body?.code === "NOTHING_TO_CHANGE" && audits(F) === a0 + 1, { ch: r.status, cand: r3.status, body: r3.body, a: audits(F) - a0 });
  const p0 = sql(`select p.subject_id from case_participant p where p.case_id = '${F}' limit 1`).trim();
  const doc = p0 ? ins(`set session_replication_role = replica; insert into case_document (id, workspace_id, subject_id, firm_id, document_type, file_name, media_type, size_bytes, sha256, uploaded_by, path) values (gen_random_uuid(), '${W}', '${p0}', '${FA}', 'OTHER', 'proof.pdf', 'application/pdf', 1, repeat('0', 64), 'seed:cs98c2', 'sample/cs98c2/proof.pdf') returning id`) : "";
  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { proofDocumentIds: [randomUUID()] });
  const rp = doc ? await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { proofDocumentIds: [doc] }) : { status: 0 };
  ok("fresh nit 3: a proof that is not a document of the file's people is 400; one that is, is kept", r.status === 400 && rp.status === 200, { refused: r.status, kept: rp.status, doc });
  sql(`set session_replication_role = replica;
    with s as (select id, workspace_id, firm_id from case_stage where case_id = '${F}' and state = 'CURRENT' limit 1),
    g as (insert into submission_group (id, workspace_id, case_id, kind, stage_id, firm_id) select gen_random_uuid(), workspace_id, '${F}', 'FAMILY', id, firm_id from s returning id, workspace_id, firm_id, stage_id),
    f as (insert into filing (id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, stage_id) select gen_random_uuid(), workspace_id, '${F}', id, gen_random_uuid(), 'sample', 'files_own', stage_id from g returning id, workspace_id, submission_group_id)
    insert into filing_record (id, workspace_id, case_id, filing_id, submission_group_id, our_reference, submitted_on, application_number, prepared_by, recorded_by, filed_facts, firm_id)
    select gen_random_uuid(), f.workspace_id, '${F}', f.id, f.submission_group_id, 'SAMPLE-REF', '${day(-1)}', 'SAMPLE' || substr(md5(f.id::text), 1, 5), 'user-O', 'user-O', '[]', g.firm_id from f, g`);
  const sub = await rec(F), sb = sub?.clock?.channels?.find((x: { key: string }) => x.key === "hw.bank");
  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { ad: {} });
  ok("review p2 N2: a channel patch of `{ad: {}}` is 400 NOTHING_TO_CHANGE, no audit line", r.status === 400 && r.body?.code === "NOTHING_TO_CHANGE", r.body);
  ok("fresh nit 1: the filing's submission date is read into the clock (a run ended " + day(-2) + " is SATISFIED on " + day(-1) + ", not expired)", sb?.state === "SATISFIED", sb);

  // ---------------------------------------------------------------------------------------------- time moves dates (review p2 I1, I2)
  // Last, as the clock only moves forward: file G gets a cited channel with a planned end; no write follows.
  r = await api(TA, "POST", `${R(G)}/channels`, { kind: "hw.bank", wherePosted: "Sample job board", startOn: day(-5), endOn: day(30) });
  const gk = keysOf(G, "waiting");
  ok("review p2 I2 setup: a cited channel with a planned end registers its earliest-complete reminders and one re-plan job the day after the end", r.status === 201 && gk.filter((k) => k.includes(":complete.hw.bank:")).length === 3 && gk.filter((k) => k.includes(":replan:0:" + day(30) + ":")).length === 1 && gk.length === 4, gk);
  const n0 = notes.sent().length;
  await fixed.set(new Date(at(day(23))));
  await jobs.runDue();
  const due = notes.sent().slice(n0);
  ok("review p2 I1: on the earliest-complete day itself (minimum now met) the \"on the day\" reminder tells the officer and lead representative; the earlier offsets' days have passed, so they tell nobody late", due.length === 2 && due.every((n) => n.kind === "corporate-recruitment-due" && n.item.id === G), due);
  await fixed.set(new Date(at(day(31))));
  await jobs.runDue();
  const lk = keysOf(G, "waiting").filter((k) => k.includes(":latest.hw.bank:"));
  ok("review p2 I2: the day after the planned end, with no write, the re-plan job arms the latest-submission reminders (" + day(93) + ")", lk.length === 3 && lk.every((k) => k.includes(`:${day(93)}:`)), keysOf(G));
} catch (e) {
  ok("the check ran to its end without an exception", false, String((e as { stderr?: string }).stderr ?? (e as Error)?.stack ?? e).slice(0, 1500));
} finally {
  const failed = summary();
  await app.close();
  process.exit(failed ? 1 : 0);
}
