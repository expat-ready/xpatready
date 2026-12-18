// CS-98c part 1 (R1.80; BACKLOG CS-98c; brief design/briefs/CS-98c.md): the recruitment record of an LMIA file, API only.
// Each Done-when line of the row has a pass and a fail, on a fixed clock (FakeClock on RECRUITMENT_CLOCK, 2027-01-20).
// On an isolated copy, through an in-process app on the copy's database, as tests/check_cs98b_lmia_setup.ts: PF-4's local
// sign-in and guard, the case firm door, the Runtime and the corporate feature. The rule tables are test fixtures: Sample
// values with made-up codes (a 28-day minimum in a 90-day window is the row's own Sample), never an immigration value.
// No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh rt_cs98c 4699 start && tsx studio/tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PATH_METADATA } from "@nestjs/common/constants.js";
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
const { CorporateRecruitmentController, RECRUITMENT_CLOCK, RECRUITMENT_RENDER } = await import("../api/src/case-delivery/corporate/recruitment.ts");
const { RecruitmentReportDocuments, REPORT_TEMPLATE, reportData } = await import("../api/src/case-delivery/corporate/report.ts");
const { runContract } = await import("../ports/contracts/contract.ts");
const { documentRenderPortContract } = await import("../ports/contracts/document-render-port.contract.ts");
const { clockOf, fileClockOf, recruitmentWarningsOf, requirementsOf, runOf } = await import("../api/src/case-delivery/corporate/advertising-clock.ts");
const { factsOf } = await import("../api/src/case-delivery/corporate/summary.ts");
const { stepOf } = await import("../api/src/case-delivery/corporate/step.ts");

const req28b = () => ({ key: "k", kinds: ["k"], min: 28, window: 90, sample: true, activeUntilDecision: false });
const T = "2027-01-20", at = (d: string) => `${d}T15:00:00.000Z`;
const day = (n: number) => new Date(Date.parse(`${T}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const fixed = new FakeClock(at(T));
// The render port with a switch, so a forced failure is tested on the real route (DW10 fail).
const real = new RecruitmentReportDocuments(), render = { fail: false, render: (k: string, d: never) => (render.fail ? Promise.reject(new Error("forced render failure")) : real.render(k, d)) };
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const local = new LocalIdentity("cs98c-check-signing-key-0123456789abcdef", () => clock.now());
const own = (feature.providers as unknown[]).filter((p) => !(p && typeof p === "object" && "provide" in p));
@Module({ controllers: [PlatformIdentityController, ...feature.controllers] as never[], providers: [Db, Workspace, Audit, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
  ...door.providers, { provide: Programs, useValue: { startableMissing: async () => [] } }, Runtime, { provide: FO_PERSON_PORT, useValue: foPersonPort }, ...own, { provide: RECRUITMENT_CLOCK, useValue: fixed }, { provide: RECRUITMENT_RENDER, useValue: render }] as never[] }) class TestApp {}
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
  const TA = await tokenOf("sample-firm", "user-R"), TB = await tokenOf("sample-solo", "user-S");

  // ---------------------------------------------------------------------------------------------- fixtures (Sample)
  const run = Date.now().toString(36), SP = `sp${run}`;
  const K = [`cs98c-${run}-hi`, `cs98c-${run}-lo`];
  const S = { applies_to: K, effective_from: "2020-01-01", source_ref: "Sample" };
  const ref = (list: string, code: string, flags: Record<string, unknown> | null) => ({ ...S, list, code, label: `Sample ${code}`, flags });
  const adv = (kind: string, min: number) => ({ ...S, channel_requirement: "REQUIRED", channel_kind: kind, min_consecutive_days: min, window_days: 90, stays_active_until_decision: false });
  const RULES = [{ key: `cs98c.${run}`, label: "CS-98c fixture rules (Sample)", sha256: "0".repeat(64),
    wage_thresholds: [{ ...S, applies_to: [K[0]], region: SP, hourly_cents: 3000, currency: "CAD" }],
    prevailing_wages: [{ ...S, occupation: "occ.one", region: SP, hourly_cents: 2800 }],
    advertising: [adv("hw.bank", 28), adv("hw.national", 28), adv("lw.bank", 56)], validity: [], restrictions: [],
    reference_lists: [ref("REGION", SP, null), ref("CHANNEL_KIND", "hw.bank", { stream: "high_wage" }), ref("CHANNEL_KIND", "hw.national", { stream: "high_wage" }), ref("CHANNEL_KIND", "lw.bank", { stream: "low_wage" }),
      ref("RESIDENCE_STATUS", "rs.flagged", { needs_rejection_reason: true }), ref("RESIDENCE_STATUS", "rs.plain", null), ref("CANDIDATE_OUTCOME", "out.hired", { hired: true }), ref("CANDIDATE_OUTCOME", "out.rejected", null), ref("REJECTION_REASON", "rr.skills", null)] }];
  const pw = randomUUID(), pr = randomUUID(), pr2 = randomUUID(), HI = randomUUID(), LO = randomUUID();
  sql(`set session_replication_role = replica;
    insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by) values ('${pw}', '${W}', 'cs98c-${run}-pw', 'PATHWAY', 'Sample corporate (CS-98c)', 'CORPORATE', 'seed'), ('${pr}', '${W}', 'cs98c-${run}-pr', 'PROGRAM', 'Sample LMIA high', null, 'seed'), ('${pr2}', '${W}', 'cs98c-${run}-pr2', 'PROGRAM', 'Sample LMIA low', null, 'seed');
    update program_def set parent_node_key = 'cs98c-${run}-pw' where id in ('${pr}', '${pr2}');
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
  const ch = (b: Res, kind: string) => b.body?.clock?.channels?.find((x: { key: string }) => x.key === kind);
  const audits = (c: string) => Number(sql(`select count(*) from audit_event where entity_key = '${c}' and action like 'lmia_file.%'`));
  ok("setup: two Sample corporate combinations with fixture rules, a company client, two high-wage files open (201)", !!F && !!G && !!L && !!L2, [F, G]);
  const r0 = await rec(F);
  ok("AG-17-23 pass: a new file's clock is \"not started\", the fixture rules are marked Sample", r0?.clock?.words === "not started" && r0?.clock?.sample === true && r0?.band === "high_wage" && r0?.clock?.channels?.length === 2, r0?.clock);

  // ---------------------------------------------------------------------------------------------- DW1 day X of Y, minimum met
  const a0 = audits(F);
  let r = await api(TA, "POST", `${R(F)}/channels`, { kind: "hw.bank", wherePosted: "Sample job board", startOn: day(-10) });
  const C1 = r.body?.channelId as string;
  ok("CS-98c DW1 pass: a channel started 10 days ago against the Sample 28-day minimum shows \"day 10 of 28\"", r.status === 201 && ch(r, "hw.bank")?.words === "day 10 of 28", ch(r, "hw.bank"));
  ok("CS-98c DW1 fail: the day it was posted is not yet a full day: not \"day 11 of 28\", and a channel started 9 days ago reads day 9",
    ch(r, "hw.bank")?.words !== "day 11 of 28" && clockOf({ key: "k", kinds: ["k"], min: 28, window: 90, sample: true, activeUntilDecision: false }, [{ kind: "k", startOn: day(-9), endOn: null }], T, null).words === "day 9 of 28");
  ok("AG-17-22: one audit line in the write's transaction, and the stored step equals a fresh recompute (Advertising & recruitment)",
    audits(F) === a0 + 1 && await (async () => { const f = await factsOf(db, F); return !!f && f.job.currentStep === stepOf(f).step && f.job.currentStep === "ADVERTISING_RECRUITMENT"; })());
  await fixed.set(at(day(18)));
  r = await api(TA, "GET", R(F));
  ok("CS-98c DW1 pass: at day 28 the channel shows \"minimum met\", with its earliest recruitment-complete date", ch(r, "hw.bank")?.words === "minimum met" && ch(r, "hw.bank")?.earliestComplete === day(18), ch(r, "hw.bank"));
  await fixed.set(at(day(17)));
  r = await api(TA, "GET", R(F));
  ok("CS-98c DW1 fail: at day 27 it is still running (\"day 27 of 28\"), not met", ch(r, "hw.bank")?.words === "day 27 of 28", ch(r, "hw.bank"));
  const gap = runOf([{ startOn: day(-20), endOn: day(-6) }, { startOn: day(-4), endOn: null }], T), joined = runOf([{ startOn: day(-20), endOn: day(-6) }, { startOn: day(-5), endOn: null }], T);
  ok("CS-98c DW1 gap: a one-day gap restarts the run (day 4); without the gap the runs join (day 20)", gap?.days === 4 && joined?.days === 20, [gap, joined]);
  // Review r1 I1: a run that met the minimum still counts after the channel is reposted.
  const repost = [{ kind: "k", startOn: "2027-01-01", endOn: "2027-02-15" }, { kind: "k", startOn: "2027-03-01", endOn: null }];
  ok("review r1 I1 pass: a 46-day run then a repost: submitted 10 Mar → \"satisfied\"; before submission on 10 Mar → \"minimum met\" (not \"day 9 of 28\")",
    clockOf(req28b(), repost, "2027-03-10", "2027-03-10").state === "SATISFIED" && clockOf(req28b(), repost, "2027-03-10", null).words === "minimum met", [clockOf(req28b(), repost, "2027-03-10", "2027-03-10"), clockOf(req28b(), repost, "2027-03-10", null)]);
  const oldThenNew = [{ kind: "k", startOn: "2026-09-01", endOn: "2026-09-30" }, { kind: "k", startOn: day(-3), endOn: null }];
  ok("review r1 I1 fail: a met run that has left its window does not count: the repost reads \"day 3 of 28\"; submitted today → \"expired\"",
    clockOf(req28b(), oldThenNew, T, null).words === "day 3 of 28" && clockOf(req28b(), oldThenNew, T, T).state === "EXPIRED", clockOf(req28b(), oldThenNew, T, null));
  // Review r1 I2: a ONE_OF group's kinds never join into one run.
  const anyOf = { ...req28b(), key: "one_of", kinds: ["a", "b"] };
  ok("review r1 I2 fail: kind a for 15 days, then kind b for the next 15 → not met (\"day 15 of 28\")",
    clockOf(anyOf, [{ kind: "a", startOn: day(-30), endOn: day(-16) }, { kind: "b", startOn: day(-15), endOn: null }], T, null).words === "day 15 of 28");
  ok("review r1 I2 pass: one kind of the group for 30 days → \"minimum met\"", clockOf(anyOf, [{ kind: "a", startOn: day(-30), endOn: null }, { kind: "b", startOn: day(-15), endOn: null }], T, null).words === "minimum met");
  await fixed.set(at(T));

  // ---------------------------------------------------------------------------------------------- DW2 the least-advanced channel
  r = await api(TA, "POST", `${R(F)}/channels`, { kind: "hw.national", wherePosted: "Sample national site", startOn: day(-5), proofDocumentIds: [] });
  const C2 = r.body?.channelId as string;
  ok("CS-98c DW2 pass: two required channels at day 10 and day 5 → the file's clock reads \"day 5 of 28\" (the least-advanced)", r.body?.clock?.words === "day 5 of 28" && r.body?.clock?.leastAdvanced === "hw.national", r.body?.clock);
  ok("CS-98c DW2 fail: not the most advanced one's \"day 10 of 28\"", r.body?.clock?.words !== "day 10 of 28");

  // ---------------------------------------------------------------------------------------------- DW3 expired
  await api(TA, "POST", `${R(G)}/channels`, { kind: "hw.bank", wherePosted: "Sample job board", startOn: "2026-09-01", endOn: "2026-09-30" });
  r = await api(TA, "POST", `${R(G)}/channels`, { kind: "hw.national", wherePosted: "Sample national site", startOn: "2026-09-01", endOn: "2026-09-30" });
  const exp = (r.body?.warnings ?? []).filter((w: { code: string }) => w.code === "ADVERTISING_EXPIRED");
  ok("CS-98c DW3 pass: channels whose window passed (ended 30 Sep: the 28 days fit the 90 before submission up to 2 Dec) → CRITICAL \"expired\" on each, the clock reads \"expired\"",
    exp.length === 2 && exp.every((w: { level: string; message: string }) => w.level === "CRITICAL" && /expired/.test(w.message)) && r.body?.clock?.words === "expired" && ch(r, "hw.bank")?.latestSubmission === "2026-12-02", [r.body?.warnings, r.body?.clock]);
  const req28 = { key: "k", kinds: ["k"], min: 28, window: 90, sample: true, activeUntilDecision: false }, sept = [{ kind: "k", startOn: "2026-09-01", endOn: "2026-09-30" }];
  ok("CS-98c DW3 pass/fail: submitted after the window (3 Dec, or today) → \"expired\"; submitted inside it (2 Dec, the last day; 15 Nov) → \"satisfied\"",
    clockOf(req28, sept, T, T).state === "EXPIRED" && clockOf(req28, sept, T, "2026-12-03").state === "EXPIRED" && clockOf(req28, sept, T, "2026-12-02").state === "SATISFIED" && clockOf(req28, sept, T, "2026-11-15").state === "SATISFIED");
  ok("CS-98c DW3 fail: on its last day (2 Dec) the window is closing, not expired", clockOf(req28, sept, "2026-12-02", null).state === "WINDOW_CLOSING" && clockOf(req28, sept, "2026-12-03", null).state === "EXPIRED");
  // Fresh review I1: a run that ended short of its minimum carries no dates, and gives the file none.
  const short = [{ kind: "k", startOn: day(-40), endOn: day(-31) }], shortReqs = [req28b(), { ...req28b(), key: "m", kinds: ["m"] }];
  const shortOther = [...short, { kind: "m", startOn: day(-100), endOn: null }];
  const sc = clockOf(req28b(), short, T, null), sf = fileClockOf(shortReqs, shortOther, T, null);
  ok("fresh review I1 pass: a run that ended at day 10 of 28 is too short and carries no dates; the file has no earliest-complete or latest-submission date from it",
    sc.state === "TOO_SHORT" && sc.earliestComplete === null && sc.latestSubmission === null && clockOf(req28b(), short, T, T).latestSubmission === null && sf.earliestRecruitmentComplete === null && sf.latestSubmission === null, [sc, sf]);
  const longer = [{ kind: "k", startOn: day(-40), endOn: day(-12) }], lc = clockOf(req28b(), longer, T, null);
  ok("fresh review I1 fail: the same channel run for 29 days meets the minimum and carries both dates", lc.state === "MINIMUM_MET" && lc.earliestComplete === day(-12) && lc.latestSubmission === day(-12 + 90 - 28 + 1), lc);
  // Second fresh review I1: an ad still posted but recorded to end before its minimum never completes, so it carries no date.
  const postedShort = [{ kind: "k", startOn: day(-10), endOn: day(5) }], ps = clockOf(req28b(), postedShort, T, null), pf = fileClockOf([req28b()], postedShort, T, null);
  ok("second fresh review I1 pass: an ad posted 10 days ago and recorded to end in 5 (16 days of 28) reads \"day 10 of 28\" with no earliest-complete date, on the channel or the file",
    ps.state === "RUNNING" && ps.words === "day 10 of 28" && ps.earliestComplete === null && pf.earliestRecruitmentComplete === null, [ps, pf]);
  const postedLong = [{ kind: "k", startOn: day(-10), endOn: day(20) }], pl = clockOf(req28b(), postedLong, T, null), plf = fileClockOf([req28b()], postedLong, T, null);
  const openEnded = clockOf(req28b(), [{ kind: "k", startOn: day(-10), endOn: null }], T, null);
  ok("second fresh review I1 fail: the same ad recorded to end in 20 days (31 of 28), or with no end, keeps start + 28",
    pl.earliestComplete === day(18) && plf.earliestRecruitmentComplete === day(18) && openEnded.earliestComplete === day(18), [pl, openEnded]);
  ok("CS-98c DW3 fail: a file inside its window raises no expired warning", !((await rec(F))?.warnings ?? []).some((w: { code: string }) => w.code === "ADVERTISING_EXPIRED"));

  // ---------------------------------------------------------------------------------------------- DW4 one combined warning
  const three = (rs: string, tag: string) => ["One", "Two", "Three"].map((n) => ({ name: `Sample ${tag} ${n}`, receivedOn: day(-3), channelId: null, residenceStatusRef: rs, outcomeRef: "out.rejected" }));
  r = await api(TA, "POST", `${R(G)}/candidates`, { candidates: three("rs.plain", "Plain") });
  ok("CS-98c DW4 fail: three rejected candidates whose status needs no reason → no warning", r.status === 201 && !(r.body?.warnings ?? []).some((w: { code: string }) => w.code === "REJECTION_REASON_MISSING"), r.body);
  r = await api(TA, "POST", `${R(F)}/candidates`, { candidates: [...three("rs.flagged", "Flagged"), { name: "Sample Flagged Hired", receivedOn: day(-3), residenceStatusRef: "rs.flagged", outcomeRef: "out.hired" }] });
  const miss = (r.body?.warnings ?? []).filter((w: { code: string }) => w.code === "REJECTION_REASON_MISSING");
  ok("CS-98c DW4 pass: three flagged, rejected candidates with no reason → ONE combined CRITICAL (count 3; the hired one needs none), not three", r.status === 201 && miss.length === 1 && miss[0].level === "CRITICAL" && miss[0].detail?.count === 3, miss);
  const ids = r.body?.candidateIds as string[];
  for (const id of ids.slice(0, 3)) await api(TA, "PATCH", `${R(F)}/candidates/${id}`, { rejectionReasonRef: "rr.skills" });
  ok("CS-98c DW4 pass: reasons recorded → the combined warning is gone", !((await rec(F))?.warnings ?? []).some((w: { code: string }) => w.code === "REJECTION_REASON_MISSING"));
  r = await api(TA, "PATCH", `${R(F)}/candidates/${ids[0]}`, { outcomeRef: "out.unknown" });
  ok("CS-98c fail: an outcome not on the release's list → 400 on outcomeRef", r.status === 400 && !!r.body?.fields?.outcomeRef, r.body);

  // ---------------------------------------------------------------------------------------------- DW5 one entry per applicant
  await api(TA, "POST", `${R(F)}/candidates`, { candidates: [{ name: "José Sample-Smith", receivedOn: day(-2), channelId: C1, residenceStatusRef: "rs.plain", outcomeRef: "out.rejected", note: `SECRET-NOTE-${run}` }] });
  const n0 = Number(sql(`select count(*) from corp_candidate where case_id = '${F}'`));
  r = await api(TA, "POST", `${R(F)}/candidates`, { candidates: [{ name: "jose  SAMPLE SMITH.", receivedOn: day(-1) }] });
  ok("CS-98c DW5 fail: the same name (case, punctuation, accents ignored) → 409 \"Same person?\" naming the entry, its date and channel; nothing added",
    r.status === 409 && r.body?.code === "SAME_NAME" && /José Sample-Smith is already logged \(received .+ via Sample job board\)\. Same person\?/.test(r.body?.detail) && Number(sql(`select count(*) from corp_candidate where case_id = '${F}'`)) === n0, r.body);
  r = await api(TA, "POST", `${R(F)}/candidates`, { candidates: [{ name: "jose  SAMPLE SMITH.", receivedOn: day(-1) }], differentPerson: true });
  ok("CS-98c DW5 pass: \"Different person\" saves it", r.status === 201 && Number(sql(`select count(*) from corp_candidate where case_id = '${F}'`)) === n0 + 1, r.body);

  const plain = (await rec(F))?.candidates?.find((c: { name: string }) => c.name === "Sample Flagged Hired")?.id;
  r = await api(TA, "PATCH", `${R(F)}/candidates/${plain}`, { name: "sample flagged ONE" });
  const renamed = await api(TA, "PATCH", `${R(F)}/candidates/${plain}`, { name: "Sample Flagged Hired", differentPerson: true });
  ok("review r1 nit: a rename onto another entry's name → 409 SAME_NAME, unchanged; a rename to its own name with Different person → 200",
    r.status === 409 && r.body?.code === "SAME_NAME" && sql(`select name from corp_candidate where id = '${plain}'`) === "Sample Flagged Hired" && renamed.status === 200, [r.body, renamed.status]);

  // ---------------------------------------------------------------------------------------------- DW8 the ad against the job
  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { ad: { wageMinor: 3000 } });
  const wage = (r.body?.warnings ?? []).filter((w: { code: string; detail: { field: string } }) => w.code === "AD_DIFFERS" && w.detail.field === "wage");
  ok("CS-98c DW8 pass: an ad whose wage differs from the job's → CRITICAL naming \"wage\" and the ad", r.status === 200 && wage.length === 1 && wage[0].level === "CRITICAL" && /wage in the ad on Sample job board/.test(wage[0].message), r.body?.warnings);
  r = await api(TA, "PATCH", `${R(F)}/channels/${C1}`, { ad: { wageMinor: 3100, hoursPerWeek: 40, locationId: L } });
  ok("CS-98c DW8 fail: the same wage, hours and location → no ad warning", !(r.body?.warnings ?? []).some((w: { code: string }) => w.code === "AD_DIFFERS"), r.body?.warnings);
  r = await api(TA, "PATCH", `${R(F)}/channels/${C2}`, { ad: { locationId: L2, dutiesMatch: false } });
  const fields = (r.body?.warnings ?? []).filter((w: { code: string }) => w.code === "AD_DIFFERS").map((w: { detail: { field: string } }) => w.detail.field).sort().join();
  ok("CS-98c DW8 pass: another location and dutiesMatch false → CRITICAL for each, naming the field", fields === "duties,location", r.body?.warnings);
  // fresh3 I1: two AD_DIFFERS are open on one file; a waiver names which by its fingerprint, never the first by code.
  const W8 = `/runtime/cases/${F}/corporate/warnings/AD_DIFFERS/waive`, adOf = (ws: { code: string; detail: { field: string } }[], field: string) => ws.find((w) => w.code === "AD_DIFFERS" && w.detail.field === field) as { fingerprint: string; passed: unknown } | undefined;
  const locW = adOf(r.body?.warnings ?? [], "location"), passes0 = Number(sql(`select count(*) from corp_warning_pass where case_id = '${F}'`));
  const w0 = await api(TA, "POST", W8, { reason: "Sample: the ad named the head office" });
  ok("fresh3 I1 fail: waiving AD_DIFFERS with two open and no fingerprint → 409 WHICH_WARNING, nothing stored", w0.status === 409 && w0.body?.code === "WHICH_WARNING" && Number(sql(`select count(*) from corp_warning_pass where case_id = '${F}'`)) === passes0, w0.body);
  const w1 = await api(TA, "POST", W8, { reason: "Sample: the ad named the head office", fingerprint: locW?.fingerprint });
  const after8 = (await api(TA, "GET", `/runtime/cases/${F}/corporate/warnings`)).body?.warnings ?? [];
  const line8 = sql(`select detail->>'fingerprint' from audit_event where entity_key = '${F}' and action = 'lmia_file.warning.waived' order by at desc limit 1`).trim();
  ok("fresh3 I1 pass: with the location's fingerprint the location warning is waived, the duties one stays open, and the audit line names the fingerprint", w1.status === 200 && !!adOf(after8, "location")?.passed && !adOf(after8, "duties")?.passed && line8 === locW?.fingerprint, { status: w1.status, body: w1.body?.code, line8, fp: locW?.fingerprint });
  await api(TA, "PATCH", `${R(F)}/channels/${C2}`, { ad: { locationId: null, dutiesMatch: true } });
  ok("CS-98c DW8: the recruitment warnings are the file's own, passed the CS-98b way (in GET warnings)", ((await api(TA, "GET", `/runtime/cases/${F}/corporate/warnings`)).body?.warnings ?? []).some((w: { code: string }) => w.code === "PROOF_MISSING"));

  // ---------------------------------------------------------------------------------------------- review r1 I3: the file summary
  // The summary is CS-98b's route on the system day (not RECRUITMENT_CLOCK), so the clock's words are checked by shape here.
  const sum = (await api(TA, "GET", `/runtime/cases/${F}/corporate/summary`)).body;
  const items = (step: string) => (sum?.steps?.find((x: { step: string }) => x.step === step)?.items ?? []) as { key: string; status: string; reason: string | null; due: string | null }[];
  const recItems = items("ADVERTISING_RECRUITMENT"), setupW = items("SET_UP").find((i) => i.key === "warnings");
  ok("review r1 I3 pass: Advertising & recruitment lists the clock (its words), candidates, rejection reasons, ads and the recruitment warnings (Open: PROOF_MISSING)",
    recItems.map((i) => i.key).join() === "channels,candidates,rejection_reasons,ads,recruitment_warnings" && /^Clock: .+\(Sample rule\)$/.test(recItems[0].reason ?? "") && recItems[0].status === "IN_PROGRESS"
    && recItems.find((i) => i.key === "rejection_reasons")?.status === "DONE" && /PROOF_MISSING/.test(recItems.find((i) => i.key === "recruitment_warnings")?.reason ?? ""), recItems);
  ok("review r1 I3 fail: the recruitment warnings never show under Set-up", !/PROOF_MISSING|AD_DIFFERS|REJECTION/.test(setupW?.reason ?? ""), setupW);

  // ---------------------------------------------------------------------------------------------- DW6 Change stream (BR-8)
  // Change stream (CS-98b part 2) is not on main yet: the new file is opened on the low-wage combination and linked
  // STREAM_CHANGED, as Change stream will do; only channels logged on the new file count.
  const N = await open({ combinationId: LO, hourlyWageMinor: 2900, streamReason: "Sample: the stream changed" });
  sql(`insert into corp_case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FA}', '${F}', '${N}', 'STREAM_CHANGED', 'seed:cs98c')`);
  const rn = await rec(N);
  ok("CS-98c DW6 pass: after Change stream the new file's clock starts at \"not started\" (its low-wage requirement), while the old file has run 10 days",
    rn?.band === "low_wage" && rn?.clock?.words === "not started" && rn?.clock?.channels?.map((c: { key: string }) => c.key).join() === "lw.bank" && rn?.channels?.length === 0 && (await rec(F))?.channels?.length === 2, rn?.clock);
  const carried = fileClockOf(requirementsOf(RULES as never, "low_wage", T), [{ kind: "hw.bank", startOn: day(-10), endOn: null }], T, null);
  ok("CS-98c DW6 fail: the old file's channel counts nothing towards the new stream's minimum, and logging it on the new file → 400 OTHER_STREAM",
    carried.words === "not started" && (await api(TA, "POST", `${R(N)}/channels`, { kind: "hw.bank", wherePosted: "Sample job board", startOn: day(-10) })).body?.code === "OTHER_STREAM", carried);

  // ---------------------------------------------------------------------------------------------- DW7 never the employer's
  const asClient = await api(null, "GET", R(F), undefined, { "x-actor": "user-P" });
  const portal = await api("not-a-staff-token", "GET", R(F));
  const portalPaths = Object.getOwnPropertyNames(CorporateRecruitmentController.prototype).map((k) => `${Reflect.getMetadata(PATH_METADATA, CorporateRecruitmentController)}/${Reflect.getMetadata(PATH_METADATA, (CorporateRecruitmentController.prototype as never)[k]) ?? ""}`);
  ok("CS-98c DW7 fail: a client-side read of candidates (the case's client actor, or a token that is not a staff session) → refused, no candidate in the answer; no route is under /api/portal",
    [401, 403, 404].includes(asClient.status) && [401, 403, 404].includes(portal.status) && !/Sample Flagged/.test(asClient.raw + portal.raw) && portalPaths.every((p) => !/portal/.test(p)), [asClient.status, portal.status]);
  const b = await api(TB, "GET", R(F)), staff = await api(TA, "GET", R(F));
  ok("CS-98c DW7 pass: the firm's staff read the log (200); another firm's staff → 404", staff.status === 200 && staff.body?.candidates?.length === n0 + 1 && b.status === 404, [staff.status, b.status]);
  // CS-W3 census (round 3): another firm's staff get 404 on every write and the report, and nothing is written.
  const counts = () => sql(`select (select count(*) from corp_recruitment_channel where case_id = '${F}') || ':' || (select count(*) from corp_candidate where case_id = '${F}') || ':' || (select count(*) from audit_event where entity_key = '${F}')`);
  const before = counts(), cand0 = staff.body?.candidates?.[0]?.id as string;
  const other = [await api(TB, "POST", `${R(F)}/channels`, { kind: "hw.bank", wherePosted: "Other firm board", startOn: day(-1) }), await api(TB, "PATCH", `${R(F)}/channels/${C1}`, { wherePosted: "Other firm" }),
    await api(TB, "POST", `${R(F)}/candidates`, { candidates: [{ name: "Other Firm Sample", receivedOn: day(-1), residenceStatusRef: "rs.plain", outcomeRef: "out.rejected" }] }), await api(TB, "PATCH", `${R(F)}/candidates/${cand0}`, { name: "Other Firm Rename" }),
    await api(TB, "POST", `${R(F)}/report`)];
  ok("CS-W3 census pass (CS-98c recruitment): another firm's staff → 404 on both channel writes, both candidate writes and the report; nothing written, no audit line", other.every((x) => x.status === 404) && counts() === before, [other.map((x) => x.status), before, counts()]);
  ok("CS-W3 census fail (CS-98c recruitment): the same writes by the file's own firm do reach it (not a blanket 404)", (await api(TA, "PATCH", `${R(F)}/candidates/${cand0}`, { note: "own firm" })).status === 200 && counts() !== before);

  // ---------------------------------------------------------------------------------------------- a malformed id (R1.10, J-10 W5)
  // NIGHTLY-J10-IDS: each recruitment route with a body checks its ids before the body, as the LMIA-file routes do
  // (NIGHTLY-FIX-1215); the body check is unchanged, so an unknown field on well-formed ids still answers 400 with its field.
  const unk = { pf28Unknown: "x" }, NO = "not-a-uuid", beforeIds = counts();
  const withBody = (c: string, ch: string, ca: string): [string, string][] => [["POST", `${R(c)}/channels`], ["PATCH", `${R(c)}/channels/${ch}`], ["POST", `${R(c)}/candidates`], ["PATCH", `${R(c)}/candidates/${ca}`]];
  const badIds = await Promise.all([...withBody(NO, randomUUID(), randomUUID()), ...withBody(randomUUID(), NO, NO).filter(([m]) => m === "PATCH"), ...withBody(F, NO, NO).filter(([m]) => m === "PATCH")].map(([m, u]) => api(TA, m!, u!, unk)));
  ok("NIGHTLY-J10-IDS fail: a malformed case, channel or candidate id with an unknown field in the body → 404 NOT_FOUND on each of the 4 body routes (8 probes; the id first)",
    badIds.length === 8 && badIds.every((x) => x.status === 404 && x.body?.code === "NOT_FOUND"), badIds.map((x) => x.status));
  const goodIds = await Promise.all(withBody(F, C1, cand0).map(([m, u]) => api(TA, m!, u!, unk)));
  ok("NIGHTLY-J10-IDS pass: the firm's own well-formed ids with an unknown field → 400 with a field error on each (the body check unchanged); nothing written",
    goodIds.every((x) => x.status === 400 && !!x.body?.fields && Object.keys(x.body.fields).length > 0) && counts() === beforeIds, goodIds.map((x) => [x.status, x.body?.code, Object.keys(x.body?.fields ?? {})]));

  // NIGHTLY-J10-IDS-MINORS (3): each body route names an unknown field in its 400, also beside another problem (before:
  // only the first problem, an unknown top-level key as "body", hidden by a missing field that came first).
  const named = await Promise.all(withBody(F, C1, cand0).map(([m, u]) => api(TA, m!, u!, unk)));
  ok("NIGHTLY-J10-IDS-MINORS (3) pass: an unknown field alone → 400 INVALID naming it in fields and in the detail, on each of the 4 body routes; nothing written",
    named.every((x) => x.status === 400 && x.body?.code === "INVALID" && x.body?.fields?.pf28Unknown === "This field is not allowed here." && /pf28Unknown/.test(x.body?.detail) && !/Invalid input/.test(x.raw)) && counts() === beforeIds,
    named.map((x) => [x.status, x.body?.fields, x.body?.detail]));
  const both = await api(TA, "POST", `${R(F)}/candidates`, { candidates: [{ receivedOn: day(-1), outcomeRef: "out.rejected", stray: "x" }] });
  ok("NIGHTLY-J10-IDS-MINORS (3) pass: a missing name and an unknown field in one entry → 400 naming both (candidates.0.stray and candidates.0.name), the name with its own words; nothing written",
    both.status === 400 && both.body?.fields?.["candidates.0.stray"] === "This field is not allowed here." && both.body?.fields?.["candidates.0.name"] === "Give the applicant's name." && /2 fields need a change/.test(both.body?.detail) && counts() === beforeIds, both.body);
  const one = await api(TA, "POST", `${R(F)}/channels`, { kind: "hw.bank", wherePosted: "Sample board", startOn: "2027-13-40" });
  ok("NIGHTLY-J10-IDS-MINORS (3) pass: a missing field without words of its own gets the shared plain words (\"This is required.\"), never zod's \"Invalid input: …\"",
    named[0].body?.fields?.startOn === "This is required." && named[0].body?.fields?.kind === "Choose the channel kind.", named[0].body?.fields);
  ok("NIGHTLY-J10-IDS-MINORS (3) fail: one known field's problem keeps its own words as the detail and is the only field named (no unknown field invented)",
    one.status === 400 && one.body?.detail === "Give the start date as YYYY-MM-DD." && Object.keys(one.body?.fields ?? {}).join() === "startOn" && counts() === beforeIds, one.body);

  // NIGHTLY-J10-IDS-MINORS (4): an existing channel or candidate id in upper case finds its record (before: 404, the
  // in-memory === against the stored lower-case id); an unknown id in upper case stays 404, and another firm's too.
  const up = (s: string) => s.toUpperCase();
  const upCh = await api(TA, "PATCH", `${R(F)}/channels/${up(C1)}`, { wherePosted: "Sample job board" });
  const upCa = await api(TA, "PATCH", `${R(F)}/candidates/${up(cand0)}`, { note: `upper-case id ${run}` });
  // The entry's channel named in upper case in the body (checkRefs compares in memory too); a PATCH, so the report's counts below stay.
  const upIn = await api(TA, "PATCH", `${R(F)}/candidates/${cand0}`, { channelId: up(C1) });
  ok("NIGHTLY-J10-IDS-MINORS (4) pass: the channel and the candidate by their ids in upper case → 200 and changed; an entry naming its channel in upper case in the body → 200, stored on that channel",
    upCh.status === 200 && upCa.status === 200 && sql(`select note from corp_candidate where id = '${cand0}'`).includes(`upper-case id ${run}`) && upIn.status === 200
      && sql(`select channel_id from corp_candidate where id = '${cand0}'`).includes(C1), [upCh.status, upCa.status, upIn.status, upIn.body?.fields]);
  const afterUp = counts();
  const upMiss = [await api(TA, "PATCH", `${R(F)}/channels/${up(randomUUID())}`, { wherePosted: "x" }), await api(TA, "PATCH", `${R(F)}/candidates/${up(randomUUID())}`, { note: "x" }),
    await api(TB, "PATCH", `${R(up(F))}/channels/${up(C1)}`, { wherePosted: "Other firm" }), await api(TB, "PATCH", `${R(up(F))}/candidates/${up(cand0)}`, { note: "Other firm" })];
  ok("NIGHTLY-J10-IDS-MINORS (4) fail: an unknown channel or candidate id in upper case → 404, and another firm's staff with the file's ids in upper case → 404; nothing written",
    upMiss.every((x) => x.status === 404 && x.body?.code === "NOT_FOUND") && counts() === afterUp, upMiss.map((x) => x.status));

  // ---------------------------------------------------------------------------------------------- DW10 the report
  const a1 = audits(F);
  r = await api(TA, "POST", `${R(F)}/report`);
  const names = ["Sample Flagged One", "Sample Flagged Two", "Sample Flagged Three", "Sample Flagged Hired", "José Sample-Smith"];
  ok("CS-98c DW10 pass: the report is a PDF listing every channel (dates, proof) and every candidate with outcome and reason, counts by status and outcome; one audit line",
    r.status === 200 && r.type === "application/pdf" && r.raw.startsWith("%PDF-") && ["Sample job board", "Sample national site", day(-10), day(-5)].every((s) => r.raw.includes(s)) && names.every((s) => r.raw.includes(s))
    && r.raw.includes("outcome Sample out.hired") && r.raw.includes("rejection reason Sample rr.skills") && r.raw.includes("APPLICANTS: 6") && r.raw.includes("Sample rs.flagged 4") && audits(F) === a1 + 1, r.raw.slice(0, 400));
  ok("CS-98c DW10 fail: no candidate data beyond the file's fields: the note and the other file's candidates are not in the report", !r.raw.includes(`SECRET-NOTE-${run}`) && !r.raw.includes("Sample Plain"));
  render.fail = true;
  r = await api(TA, "POST", `${R(F)}/report`);
  render.fail = false;
  ok("CS-98c DW10 fail: a render failure → 502 RENDER_FAILED, nothing written", r.status === 502 && r.body?.code === "RENDER_FAILED" && audits(F) === a1 + 1, r.body);

  // ---------------------------------------------------------------------------------------------- fresh2 I1: a waiver names who
  const wf = (ids: string[], wage = 3100) => recruitmentWarningsOf(RULES as never, { stream: K[0], today: T, submittedOn: null, job: { hourlyWageMinor: wage, hoursPerWeek: 40, locationId: "L" },
    channels: [{ id: "c1", kind: "hw.bank", startOn: day(-10), endOn: null, wherePosted: "Sample board", proofDocumentIds: ["p"], adWageMinor: 3000, adHoursPerWeek: null, adLocationId: null, dutiesMatch: null }],
    candidates: ids.map((id) => ({ id, residenceStatusRef: "rs.flagged", outcomeRef: "out.rejected", rejectionReasonRef: null })) });
  const fpOf = (ws: { code: string; fingerprint: string }[], code: string) => ws.find((w) => w.code === code)?.fingerprint;
  const abc = fpOf(wf(["a", "b", "c"]), "REJECTION_REASON_MISSING"), abd = fpOf(wf(["a", "b", "d"]), "REJECTION_REASON_MISSING"), cba = fpOf(wf(["c", "b", "a"]), "REJECTION_REASON_MISSING");
  ok("fresh2 I1 fail: a waived REJECTION_REASON_MISSING for applicants A, B, C does not cover A, B, D (same count, another fingerprint: it opens again)", !!abc && !!abd && abc !== abd, { abc, abd });
  ok("fresh2 I1 pass: the same applicants in another order keep the fingerprint (the waiver still holds)", abc === cba, { abc, cba });
  const ad1 = fpOf(wf(["a"]), "AD_DIFFERS"), ad2 = fpOf(wf(["a"], 3200), "AD_DIFFERS");
  ok("fresh2: AD_DIFFERS's fingerprint follows the job's value too (a changed job wage raises a waived warning again); the same value keeps it", !!ad1 && ad1 !== ad2 && ad1 === fpOf(wf(["a"]), "AD_DIFFERS"), { ad1, ad2 });

  // ---------------------------------------------------------------------------------------------- the adapter's port contract (PF-18np DW4)
  const head = { employer: "Sample Employer", stream: "sample", generatedOn: T, clock: "day 1 of 28", sample: true, earliestComplete: null, latestSubmission: null };
  const rd = reportData({ caseNumber: "SAMPLE-1", ...head }, [], []), rdOther = reportData({ caseNumber: "SAMPLE-2", ...head }, [], []);
  const pdfText = (bytes: Uint8Array) => [...Buffer.from(bytes).toString("latin1").matchAll(/^\((.*)\) Tj T\*$/gm)].map((m) => m[1]).join("\n");
  await runContract(documentRenderPortContract, "RecruitmentReportDocuments", () => ({ render: new RecruitmentReportDocuments(), template: REPORT_TEMPLATE, data: rd, reordered: Object.fromEntries(Object.entries(rd).reverse()), other: rdOther, text: pdfText }), ok);
} catch (e) {
  ok("the check ran to its end without an exception", false, String((e as { stderr?: string }).stderr ?? (e as Error)?.stack ?? e).slice(0, 1500));
} finally {
  const failed = summary();
  await app.close();
  process.exit(failed ? 1 : 0);
}
