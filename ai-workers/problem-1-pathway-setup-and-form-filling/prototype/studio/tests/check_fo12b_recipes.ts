// FO-12b (R1.36 "A recipe sends at its time only to people with the purpose's consent; switching a recipe off stops
// queued sends"; AG-2-31 §11, AG-2-39 §11, AG-2-56 §11 for the parts this PR builds): the four lead recipes on PF-20's
// engine, the going-cold mark and its follow-up, Add to follow-up, "Enrolled in" and the run's ends. Each line passes and
// fails, on the fake clock: R0 the library and the quiet check · N new-lead thanks email · G going cold (the mark and the
// follow-up) · A Add to follow-up · S a step switched off · E the run's ends · C consent and channel · B the booking
// recipes · P the poller · K the routes' keys. Scratch database with every migration and the Sample seeds; real
// MessagePort and ConsentStore with the local email adapter; fakeJobs on a fake clock. No server, browser or model call;
// US$0. Removed at the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo12b_recipes.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { coldFrom, markOf, openDaysSince } from "../api/src/front-office/automation/recipes/going-cold.ts";
import { readFirmCalendar } from "../api/src/platform/calendar/working-days.ts";
import { GOING_COLD_DAYS, LIBRARY, RECIPE } from "../api/src/front-office/automation/recipes/library.ts";
import { MAX_TRIES, RecipesPoll } from "../api/src/front-office/automation/recipes/poll.ts";
import { foPersonQuiet } from "../api/src/front-office/automation/recipes/quiet.ts";
import { FrontOfficeRecipesController } from "../api/src/front-office/automation/recipes/routes.ts";
import { EXIT_WORDS, FrontOfficeRecipes } from "../api/src/front-office/automation/recipes/service.ts";
import { Leads } from "../api/src/front-office/sales/leads.ts";
import { Prospects } from "../api/src/front-office/sales/prospects.ts";
import { Timeline } from "../api/src/front-office/sales/timeline.ts";
import type { SalesPorts } from "../api/src/front-office/sales/public.ts";
import { auditEvent, platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { Automation, STEP_REASON } from "../api/src/platform/automation/engine.ts";
import { AutomationRegistry } from "../api/src/platform/automation/registry.ts";
import { dutiesOf, PLATFORM_ACCESS, type StaffContext } from "../api/src/platform/identity/keys.ts";
import { localEmail } from "../api/src/platform/messages/channels/email/local.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { channelsOf } from "../api/src/platform/messages/send/channels.ts";
import { Messages } from "../api/src/platform/messages/send/messages.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { fakeAlerts } from "../ports/alert.ts";
import { FakeClock } from "../ports/clock.ts";
import { EVENT } from "../ports/events.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { clearingConflicts } from "./lib/conflict-clear.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo12b_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`, WORK = join(STUDIO, "var", `fo12b-check-${process.pid}`);
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const count = (t: string, where = "true") => Number(sql(`select count(*) from ${t} where ${where}`));
async function refusal(fn: () => Promise<unknown>): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try { await fn(); return null; } catch (e) {
    const x = e as { getStatus?: () => number; getResponse?: () => unknown };
    if (!x.getStatus) return { status: 0, body: { error: String(e) } };
    return { status: x.getStatus(), body: x.getResponse!() as Record<string, unknown> };
  }
}

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  mkdirSync(WORK, { recursive: true });
  await seedSampleFirms(db);
  await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key='sample-firm'`), B = sql(`select id from platform_firm where key='sample-solo'`);
  for (const f of [A, B]) await db.msgFirm.upsert({ where: { firmId: f }, create: { firmId: f }, update: {} });
  const ctxOf = (actorId: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey: firmId === A ? "sample-firm" : "sample-solo", roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R"), T = ctxOf("user-T"), SOLO = ctxOf("user-S");
  const ws = await platformAuditWorkspaceId(db as never);

  // A fixed Monday morning in the firm's zone (Mon 2 Nov 2026 10:00 Toronto), so open days are known.
  const clock = new FakeClock(new Date("2026-11-02T15:00:00Z")), jobs = fakeJobs(clock), alerts = fakeAlerts(), files = new LocalFiles(join(WORK, "files"));
  const consent = new ConsentStore(auditEvent, clock);
  const messages = new Messages({ db, consent, files, jobs, alerts: () => alerts, channels: channelsOf([["EMAIL", localEmail]]), clock });
  await messages.register();
  const days = async (k: number) => { for (let i = 0; i < k; i++) await clock.advance({ days: 1 }); };   // a minute cron runs: one day per step
  const registry = new AutomationRegistry();
  const auto = new Automation({ db, messages, jobs, audit: auditEvent, registry, clock });
  await auto.register();
  const ports: SalesPorts = { audit: auditEvent, consent, publicOrigin: "http://localhost:4400", now: () => clock.now().getTime() };
  const leads = new Leads(db, ports), pros = new Prospects(db, ports);
  clearingConflicts(db, { prospects: Prospects.prototype });
  const svc = new FrontOfficeRecipes({ db, automation: auto, registry, audit: auditEvent, reads: { lead: (c, id) => leads.read(c, id), prospect: (c, id) => pros.read(c, id) }, now: () => clock.now() });
  svc.register(); svc.register();   // a second start registers nothing new
  const tx = <T>(f: (t: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<T>) => db.$transaction(f);
  const wording = await tx((t) => consent.publishWording(t, { firmId: A, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:fo12b" }));
  const consentTo = (personId: string) => tx((t) => consent.record(t, { firmId: A, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
  let n = 0;
  const lead = async (given: string, who: StaffContext = R, email: string | null = `${given.toLowerCase()}.${++n}@example.com`) =>
    (await leads.add(who, { requestId: randomUUID(), givenNames: given, familyName: "Sample", ...(email ? { email } : { phone: `+1 416 555 0${String(100 + ++n).slice(-3)}` }), source: "Phone call" })) as { id: string; number: string; person: { id: string } };
  const runs = (personId: string, key?: string) => db.autoRun.findMany({ where: { subjectId: personId, ...(key ? { recipe: { key } } : {}) }, include: { steps: { orderBy: { position: "asc" } }, recipe: true }, orderBy: { startedAt: "asc" } });
  const outboxTo = (personId: string) => db.msgOutbox.findMany({ where: { subjectId: personId }, orderBy: { createdAt: "asc" } });
  const created = (l: { id: string; person: { id: string } }, door = "WEB_FORM", extra: Record<string, unknown> = {}) => svc.onEvent(A, { type: EVENT.LEAD_CREATED, subjectId: l.id, payload: { leadId: l.id, personId: l.person.id, door, state: "OPEN", ownerStaffId: null, possibleMatchPersonId: null, ...extra } });
  const call = (l: { id: string; person: { id: string } }, at: Date) => sql(`insert into fo_call (firm_id, person_id, lead_id, direction, outcome, started_at, by_actor) values ('${A}', '${l.person.id}', '${l.id}', 'OUT', 'CONNECTED', '${at.toISOString()}', 'staff:${R.staffId}')`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: ws });

  // ------------------------------------------------------------------------------------------- R0 the library
  const list = await svc.recipes(R);
  ok("FO-12b R0 pass (AG-2-31 rule 1): the four lead recipes, the new-lead one on from the start and the other three off", list.map((r) => `${r.key}:${r.on}`).join() === "fo.going_cold:false,fo.new_lead:true,fo.no_show:false,fo.post_consult:false", list.map((r) => `${r.key}:${r.on}`));
  let twice = ""; try { registry.register({ ...LIBRARY[0], module: "fo" }); } catch (e) { twice = String(e); }
  ok("FO-12b R0 fail: another registration of a library key stops the start-up, naming it", /fo\.new_lead is registered twice/.test(twice), twice);
  const imported = randomUUID();
  sql(`insert into fo_person (id, firm_id, given_names, email, created_by, updated_at) values ('${imported}', '${A}', 'Imported', 'imported.${n}@example.com', 'system:import', now())`);
  const batch = randomUUID();
  const owner = sql(`select s.id from platform_staff s join platform_role_grant g on g.staff_id = s.id where s.firm_id = '${A}' and g.role = 'OWNER' limit 1`), att = randomUUID();
  sql(`insert into plat_import_attestation (id, firm_id, owner_staff_id, wording_version) values ('${att}', '${A}', '${owner}', 'v1')`);
  sql(`insert into plat_import_batch (id, firm_id, target_key, source_name, file_key, file_sha256, file_kind, mapping, importer_staff_id, attestation_id) values ('${batch}', '${A}', 'person', 'Sample CSV', 'import/${batch}/file.csv', '${"0".repeat(64)}', 'CSV', '{"Email":"email"}', '${owner}', '${att}')`);
  sql(`update plat_import_batch set state = 'DRY_RUN_READY', dry_run_hash = '${"f".repeat(64)}' where id = '${batch}'`); sql(`update plat_import_batch set state = 'RUNNING' where id = '${batch}'`);
  sql(`insert into plat_import_row (id, firm_id, batch_id, phase, row_number, outcome, record_kind, record_id) values (gen_random_uuid(), '${A}', '${batch}', 'RUN', 1, 'CREATE', 'fo_person', '${imported}')`);
  const someone = await lead("Quinn");
  const q = await tx(async (t) => [await foPersonQuiet(t, A, imported), await foPersonQuiet(t, A, someone.person.id), await foPersonQuiet(t, A, randomUUID()), await foPersonQuiet(t, B, someone.person.id)]);
  ok("FO-12b R0 pass/fail (AG-2-59 rule 2): an imported person with no lead is quiet; a person with a lead is not; a person the firm does not have is unknown (another firm's too)", q[0] === true && q[1] === false && q[2] === undefined && q[3] === undefined, q);

  // ------------------------------------------------------------------------------------------- N new-lead thanks email (AG-2-56)
  const web = await lead("Lena");
  sql(`update fo_lead set door = 'WEB_FORM' where id = '${web.id}'`);
  const n1 = await created(web), n1b = await created(web);
  await jobs.runDue();
  const webRuns = await runs(web.person.id, RECIPE.NEW_LEAD), thanks = await outboxTo(web.person.id);
  ok("FO-12b N pass (AG-2-56 rules 1, 3, 7): a web-form lead gets the thanks email at once, a SERVICE message sent without marketing consent; the run ends \"last step done\"",
    n1.started === 1 && webRuns.length === 1 && webRuns[0].steps[0].state === "SUCCESS" && thanks.length === 1 && thanks[0].class === "SERVICE" && thanks[0].state === "SENT" && webRuns[0].state === "ENDED", { n1, webRuns, thanks });
  const n1c = await created(web);
  ok("FO-12b N fail (AG-2-56 §11 \"delivered twice\"): lead.created delivered again, even after the run ended, starts nothing (one run, one email)", n1b.started === 0 && n1c.started === 0 && (await runs(web.person.id, RECIPE.NEW_LEAD)).length === 1 && (await outboxTo(web.person.id)).length === 1);
  const byHand = await lead("Hana"), booked = await lead("Bea"), match = await lead("Max"), engaged = await lead("Eli");
  sql(`update fo_lead set door = 'BOOKING' where id = '${booked.id}'`);
  sql(`update fo_lead set door = 'WEB_FORM' where id in ('${match.id}', '${engaged.id}')`);
  const none = [await created(byHand, "MANUAL"), await created(booked, "BOOKING"), await created(match, "WEB_FORM", { possibleMatchPersonId: web.person.id }), await created(engaged, "WEB_FORM", { state: "ENGAGED" })];
  ok("FO-12b N fail (AG-2-56 rule 6): a hand-added, a booking-born, a possible-match and an already-ENGAGED lead get no thanks email", none.every((x) => x.started === 0) && (await Promise.all([byHand, booked, match, engaged].map((l) => outboxTo(l.person.id)))).every((o) => o.length === 0), none);
  await svc.setOn(R, RECIPE.NEW_LEAD, false);
  const offLead = await lead("Olga");
  const nOff = await created(offLead);
  ok("FO-12b N fail (AG-2-56 rule 3, AG16-11): with the thanks email switched off, a web-form lead gets none", nOff.started === 0 && (await outboxTo(offLead.person.id)).length === 0, nOff);
  await svc.setOn(R, RECIPE.NEW_LEAD, true);

  // ------------------------------------------------------------------------------------------- G going cold (AG-2-39)
  const cal = { zone: "America/Toronto", hours: ["MON", "TUE", "WED", "THU", "FRI"].map((day) => ({ day, opens: "09:00", closes: "17:00" })), closedDays: [] as string[] };
  const last = new Date("2026-10-12T13:20:00Z");   // Mon 12 Oct 2026 09:20 Toronto
  ok("FO-12b G pass (AG-2-39 rule 3 example): last activity Mon 12 Oct 09:20, weekends closed, 7 open days → the mark from Wed 21 Oct 09:20", coldFrom(last, 7, cal).toISOString() === "2026-10-21T13:20:00.000Z", coldFrom(last, 7, cal));
  ok("FO-12b G fail (AG-2-39 §11 \"open day 6\"): a minute before, on open day 6 and 23 h 59, no mark", !markOf(last, 7, cal, new Date("2026-10-21T13:19:00Z")).cold && markOf(last, 7, cal, new Date("2026-10-21T13:21:00Z")).cold);
  ok("FO-12b G pass (AG-2-39 rule 4): the firm's number 10 → the mark from Mon 26 Oct 09:20; a closed day is not counted", coldFrom(last, 10, cal).toISOString() === "2026-10-26T13:20:00.000Z" && coldFrom(last, 7, { ...cal, closedDays: ["2026-10-14"] }).toISOString() === "2026-10-22T13:20:00.000Z");
  const cold = await lead("Cora"), warm = await lead("Wes");
  sql(`update fo_lead set arrived_at = '2026-10-21T14:00:00Z' where id in ('${cold.id}', '${warm.id}')`);   // Wed 21 Oct 10:00; 7 open days → Fri 30 Oct
  call(warm, new Date("2026-10-28T14:00:00Z"));
  const coldMark = await svc.ofRecord(R, "lead", cold.id), warmMark = await svc.ofRecord(R, "lead", warm.id);
  ok("FO-12b G pass (AG-2-39 §11 \"web-form lead nobody touched\"): a lead untouched since its arrival shows the mark, counted from arrivedAt", coldMark.goingCold?.cold === true && coldMark.goingCold.since === "2026-10-30T14:00:00.000Z" && coldMark.goingCold.lastActivityAt === "2026-10-21T14:00:00.000Z", coldMark);
  const coldCount = openDaysSince(new Date("2026-10-21T14:00:00Z"), clock.now(), await readFirmCalendar(db, A)).days;   // QA-894 at the route's own read (fresh review: the helper alone was tested)
  ok("QA-894 FIX (R1.36): the lead's own read counts the open days that really passed since its last activity, more than the firm's 7", coldMark.goingCold?.openDays === coldCount && coldCount > 7 && coldMark.goingCold?.openDaysMore !== true, { got: coldMark.goingCold?.openDays, want: coldCount });
  ok("FO-12b G fail (AG-2-39 rule 5): a call logged on day 5 starts the count again: no mark", warmMark.goingCold?.cold === false && warmMark.goingCold.lastActivityAt === "2026-10-28T14:00:00.000Z", warmMark);
  await tx((t) => messages.send(t, { firmId: A, person: { kind: "FO_PERSON", id: cold.person.id }, channel: "EMAIL", class: "SERVICE", address: `cora.x@example.com`, content: { subject: "Sample", text: "Sample" }, idempotencyKey: `fo12b:${randomUUID()}` }));
  ok("FO-12b G fail (AG-2-39 rule 5): an automatic message to the person does not reset the count (still cold, same last activity)", (await svc.ofRecord(R, "lead", cold.id)).goingCold?.lastActivityAt === "2026-10-21T14:00:00.000Z");
  const lostLead = await lead("Lou"), nurtLead = await lead("Nora"), closedLead = await lead("Cleo");
  sql(`update fo_lead set arrived_at = '2026-09-01T14:00:00Z' where id in ('${lostLead.id}', '${nurtLead.id}', '${closedLead.id}')`);
  const lostP = await pros.engage(R, lostLead.id), nurtP = await pros.engage(R, nurtLead.id);
  await pros.lost(R, lostP.id, { reasonId: sql(`select id from fo_reason where firm_id = '${A}' and kind = 'PROSPECT_LOST' and active order by sort_order limit 1`), version: lostP.version });
  sql(`update fo_prospect set stage_id = (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and kind = 'NURTURE' limit 1), created_at = '2026-09-01T14:00:00Z' where id = '${nurtP.id}'`);
  await leads.close(R, closedLead.id, { reasonId: sql(`select id from fo_reason where firm_id = '${A}' and kind = 'LEAD_CLOSE' and active order by sort_order limit 1`) });
  const noMarks = [await svc.ofRecord(R, "prospect", lostP.id), await svc.ofRecord(R, "prospect", nurtP.id), await svc.ofRecord(R, "lead", closedLead.id)];
  ok("FO-12b G fail (AG-2-39 rule 1): a lost prospect, a prospect in Nurture and a closed lead with 2 months quiet show no mark", noMarks.every((m) => m.goingCold === null), noMarks.map((m) => m.goingCold));
  await writeSetting(db, { firmId: A, key: GOING_COLD_DAYS.key, value: 10, by: "system:test", workspaceId: ws });
  ok("FO-12b G pass (AG-2-39 §11 \"the firm changes the number to 10\"): the same lead is no longer cold on Mon 2 Nov (10 open days → Thu 5 Nov)", (await svc.ofRecord(R, "lead", cold.id)).goingCold?.since === "2026-11-04T15:00:00.000Z" && (await svc.ofRecord(R, "lead", cold.id)).goingCold?.cold === false, await svc.ofRecord(R, "lead", cold.id));
  await writeSetting(db, { firmId: A, key: GOING_COLD_DAYS.key, value: 7, by: "system:test", workspaceId: ws });
  const otherFirm = await refusal(() => svc.ofRecord(SOLO, "lead", cold.id));
  ok("FO-12b G fail: another firm reading the lead's mark → 404", otherFirm?.status === 404, otherFirm);

  // The follow-up: off → no run; on → once per mark, consent checked at send time.
  const offScan = await svc.scanGoingCold(A);
  ok("FO-12b G fail (AG-2-31 §11 \"going-cold follow-up is off\"): the scan starts no run for a going-cold lead", offScan.started === 0 && (await runs(cold.person.id, RECIPE.GOING_COLD)).length === 0, offScan);
  await svc.setOn(R, RECIPE.GOING_COLD, true);
  await consentTo(warm.person.id);
  const coldWithConsent = await lead("Cass");
  await consentTo(coldWithConsent.person.id);
  sql(`update fo_lead set arrived_at = '2026-10-21T14:00:00Z' where id = '${coldWithConsent.id}'`);
  const onScan = await svc.scanGoingCold(A), again = await svc.scanGoingCold(A);
  await jobs.runDue();
  const [cRun] = await runs(cold.person.id, RECIPE.GOING_COLD), [ccRun] = await runs(coldWithConsent.person.id, RECIPE.GOING_COLD);
  ok("FO-12b G pass (AG-2-31 §11, AG-2-39 \"the recipe starts once\"): switched on, the scan starts the follow-up at once for each cold lead, and a second scan starts none", onScan.started >= 2 && again.started === 0 && !!cRun && !!ccRun && (await runs(cold.person.id, RECIPE.GOING_COLD)).length === 1 && (await runs(warm.person.id, RECIPE.GOING_COLD)).length === 0, { onScan, again });
  ok("FO-12b C pass/fail (AG-2-31 §11 \"checked for consent at send time\"): the first step went to the person with consent, and was skipped and logged for the one without; that run goes on",
    ccRun.steps[0].state === "SUCCESS" && cRun.steps[0].state === "SKIPPED" && cRun.steps[0].reason === "NO_CONSENT: MARKETING" && (await db.autoRun.findUniqueOrThrow({ where: { id: cRun.id } })).state === "RUNNING"
      && count("audit_event", `action = 'automation.step.skipped' and entity_key = '${cRun.steps[0].id}'`) === 1, { c: cRun.steps.map((s) => s.state), cc: ccRun.steps.map((s) => s.state) });
  const enrolled = await svc.ofRecord(R, "lead", coldWithConsent.id);
  ok("FO-12b pass (AG-2-94 \"Enrolled in\"): the lead's read lists the person's going-cold run with each step's state", enrolled.enrolledIn.some((r) => r.recipeKey === RECIPE.GOING_COLD && r.state === "RUNNING" && r.steps[0].state === "SUCCESS"), enrolled.enrolledIn);
  // Once per mark (AG-2-39 "starts once"): the run ended while the lead is still cold → the next scan starts nothing.
  await tx((t) => auto.endRuns(t, A, [cRun.id], "unsubscribed"));
  const afterEnd = await svc.scanGoingCold(A);
  ok("FO-12b G fail (AG-2-39 \"the recipe starts once per mark\"): its run ended, the lead still cold, the next scan starts no second run for the same mark", afterEnd.started === 0 && (await runs(cold.person.id, RECIPE.GOING_COLD)).length === 1, afterEnd);

  // ------------------------------------------------------------------------------------------- S a step switched off (AG-2-31 rule 2)
  const edited = await svc.editStep(R, RECIPE.GOING_COLD, 2, { mode: "OFF" });
  const wordingEdit = await svc.editStep(R, RECIPE.GOING_COLD, 3, { subject: "One more note (firm's words)" });
  await days(8);
  const ccSteps = (await runs(coldWithConsent.person.id, RECIPE.GOING_COLD))[0].steps, ccOut = await outboxTo(coldWithConsent.person.id);
  ok("FO-12b S fail (AG-2-31 §11 \"step 2 switched off\"): step 2 never sends", edited?.changed.join() === "mode" && ccSteps[1].state === "SKIPPED" && ccSteps[1].reason === STEP_REASON.STEP_OFF, ccSteps.map((s) => `${s.state}:${s.reason}`));
  ok("FO-12b S pass: step 3 still runs, with the firm's edited wording; one audit line per edit", ccSteps[2].state === "SUCCESS" && ccOut.filter((o) => o.class === "MARKETING").length === 2 && wordingEdit?.changed.join() === "subject" && count("audit_event", `action = 'automation.step.edited'`) === 2, { ccSteps, ccOut: ccOut.length });
  const badEdit = [await refusal(() => svc.editStep(R, "fo.nothing", 1, { mode: "OFF" })), await refusal(() => svc.editStep(R, RECIPE.GOING_COLD, 9, { mode: "OFF" }))];
  ok("FO-12b S fail: an unknown recipe or step → 404; no step is added (Release 2)", badEdit.every((r) => r?.status === 404) && count("auto_recipe_step", `recipe_id = (select id from auto_recipe where firm_id = '${A}' and key = '${RECIPE.GOING_COLD}')`) === 3, badEdit);
  await svc.editStep(R, RECIPE.GOING_COLD, 2, { mode: "AUTO" });

  // ------------------------------------------------------------------------------------------- A Add to follow-up (AG-2-31 rule 9)
  const p17lead = await lead("Bram", T), p17 = await pros.engage(T, p17lead.id);
  await consentTo(p17lead.person.id);
  const added = await svc.addToFollowUp(T, "prospect", p17.id, { recipeKey: RECIPE.GOING_COLD });
  await jobs.runDue();
  ok("FO-12b A pass (AG-2-31 §11 \"Add to follow-up on P-00017\"): a run starts for the prospect's person, with the prospect as context", added.started === true && (await runs(p17lead.person.id, RECIPE.GOING_COLD))[0]?.contextId === p17.id, added);
  const addTwice = await refusal(() => svc.addToFollowUp(T, "prospect", p17.id, { recipeKey: RECIPE.GOING_COLD }));
  const addOff = await refusal(() => svc.addToFollowUp(T, "prospect", p17.id, { recipeKey: RECIPE.NO_SHOW }));
  const addClosed = await refusal(() => svc.addToFollowUp(R, "lead", closedLead.id, { recipeKey: RECIPE.GOING_COLD }));
  const addLost = await refusal(() => svc.addToFollowUp(R, "prospect", lostP.id, { recipeKey: RECIPE.GOING_COLD }));
  const addOther = await refusal(() => svc.addToFollowUp(SOLO, "prospect", p17.id, { recipeKey: RECIPE.GOING_COLD }));
  const addQuietless = await lead("Pat", R, null);
  const addNoMail = await refusal(() => svc.addToFollowUp(R, "lead", addQuietless.id, { recipeKey: RECIPE.GOING_COLD }));
  ok("FO-12b A fail: already in it 409, a follow-up switched off 409, a closed lead and a lost prospect 409, another firm 404, a person with no email 409 (no usable channel, logged)",
    addTwice?.body.code === "ALREADY_RUNNING" && addOff?.body.code === "RECIPE_OFF" && addClosed?.body.code === "NOT_OPEN" && addLost?.body.code === "NOT_OPEN" && addOther?.status === 404 && addNoMail?.body.code === "NO_USABLE_CHANNEL"
      && count("audit_event", `action = 'automation.enrol.skipped' and entity_key = '${addQuietless.id}'`) === 1, { addTwice, addOff, addClosed, addLost, addOther, addNoMail });
  // Review round 1, finding 1: a stored email the engine would refuse (sales keeps it, MessagePort cannot use it).
  const umlaut = await lead("Uli"); await consentTo(umlaut.person.id);
  sql(`update fo_person set email = 'müller.${n}@gmx.de' where id = '${umlaut.person.id}'`);
  const addUmlaut = await refusal(() => svc.addToFollowUp(R, "lead", umlaut.id, { recipeKey: RECIPE.GOING_COLD }));
  ok("FO-12b A fail (review finding 1): a stored email no email can go to → 409 NO_USABLE_CHANNEL, logged, never a 500", addUmlaut?.status === 409 && addUmlaut.body.code === "NO_USABLE_CHANNEL" && count("audit_event", `action = 'automation.enrol.skipped' and entity_key = '${umlaut.id}'`) === 1, addUmlaut);
  sql(`update fo_lead set arrived_at = '2026-10-01T14:00:00Z' where id = '${umlaut.id}'`);
  const coldTwin = await lead("Cato"); await consentTo(coldTwin.person.id);
  sql(`update fo_lead set arrived_at = '2026-10-01T14:00:00Z' where id = '${coldTwin.id}'`);
  const scanUmlaut = await refusal(() => svc.scanGoingCold(A));
  ok("FO-12b G pass (review finding 1): the firm's scan still runs with that person in it: the others start (the scan does not roll back)", scanUmlaut === null && (await runs(coldTwin.person.id, RECIPE.GOING_COLD)).length === 1 && (await runs(umlaut.person.id, RECIPE.GOING_COLD)).length === 0, scanUmlaut);

  // ------------------------------------------------------------------------------------------- E the run's ends (AG-2-31 rule 8)
  const endRun = async (key: string, personId: string) => (await runs(personId, key)).at(-1)!;
  // booked
  await svc.onEvent(A, { type: EVENT.BOOKING_SCHEDULED, subjectId: randomUUID(), payload: bookingPayload(p17lead.person.id, p17.id, "SCHEDULED") });
  const bookedRun = await endRun(RECIPE.GOING_COLD, p17lead.person.id);
  ok("FO-12b E pass (AG-2-31 rule 8 \"the person books\"): a booking ends the follow-up \"booked\" and cancels its queued steps", bookedRun.state === "ENDED" && bookedRun.exitReason === EXIT_WORDS.BOOKED && bookedRun.steps.slice(1).every((s) => s.state === "CANCELLED"), bookedRun);
  await days(10);
  const p17out = await outboxTo(p17lead.person.id);
  ok("FO-12b E fail: after the end no later step sends (still one message)", p17out.filter((o) => o.class === "MARKETING").length === 1, { out: p17out.map((o) => `${o.class}:${o.state}`), steps: (await endRun(RECIPE.GOING_COLD, p17lead.person.id)).steps.map((x) => x.state) });
  // a closed lead ends only that lead's run
  const two = await lead("Tess");
  await consentTo(two.person.id);
  const twoB = await leads.add(R, { requestId: randomUUID(), personId: two.person.id, source: "Phone call", confirmedNew: true }) as { id: string };
  await svc.addToFollowUp(R, "lead", two.id, { recipeKey: RECIPE.GOING_COLD });
  await leads.close(R, twoB.id, { reasonId: sql(`select id from fo_reason where firm_id = '${A}' and kind = 'LEAD_CLOSE' and active order by sort_order limit 1`) });
  await svc.onEvent(A, { type: EVENT.LEAD_CLOSED, subjectId: twoB.id, payload: {} });
  ok("FO-12b E fail (AG-2-31 §12): the person's other lead closed → this lead's run goes on", (await endRun(RECIPE.GOING_COLD, two.person.id)).state === "RUNNING");
  await leads.close(R, two.id, { reasonId: sql(`select id from fo_reason where firm_id = '${A}' and kind = 'LEAD_CLOSE' and active order by sort_order limit 1`) });
  await svc.onEvent(A, { type: EVENT.LEAD_CLOSED, subjectId: two.id, payload: {} });
  const twoRun = await endRun(RECIPE.GOING_COLD, two.person.id);
  ok("FO-12b E pass: its own lead closed → the run ends \"lead closed\", logged once", twoRun.state === "ENDED" && twoRun.exitReason === EXIT_WORDS.LEAD_CLOSED && count("audit_event", `action = 'automation.run.ended' and entity_key = '${twoRun.id}'`) === 1, twoRun);
  const tl = await new Timeline(db, leads, pros).lead(R, two.id);
  ok("FO-12b E pass (AG-2-31 §9, review finding 7): the lead's timeline shows the follow-up's start and its end with the reason", tl.lines.some((l) => l.type === "automation.run.enrolled") && tl.lines.some((l) => l.type === "automation.run.ended" && /lead closed/.test(l.summary)), tl.lines.map((l) => l.type));
  const tlOther = await new Timeline(db, leads, pros).lead(R, twoB.id);
  ok("FO-12b E fail: the person's other lead's timeline does not show this lead's follow-up", !tlOther.lines.some((l) => l.type.startsWith("automation.")), tlOther.lines.map((l) => l.type));
  // engaged, won, lost
  const eng = await lead("Ezra"); await consentTo(eng.person.id);
  await svc.addToFollowUp(R, "lead", eng.id, { recipeKey: RECIPE.GOING_COLD });
  const engP = await pros.engage(R, eng.id);
  await svc.onEvent(A, { type: EVENT.LEAD_ENGAGED, subjectId: engP.id, payload: { leadId: eng.id } });
  ok("FO-12b E pass: Engage ends the lead's run \"engaged\"", (await endRun(RECIPE.GOING_COLD, eng.person.id)).exitReason === EXIT_WORDS.ENGAGED);
  await svc.addToFollowUp(R, "prospect", engP.id, { recipeKey: RECIPE.GOING_COLD });
  await svc.onEvent(A, { type: EVENT.PROSPECT_LOST, subjectId: engP.id, payload: {} });
  ok("FO-12b E pass: the prospect lost ends its run \"prospect lost\"", (await endRun(RECIPE.GOING_COLD, eng.person.id)).exitReason === EXIT_WORDS.LOST);
  const wonL = await lead("Wanda"); await consentTo(wonL.person.id);
  const wonP = await pros.engage(R, wonL.id);
  await svc.addToFollowUp(R, "prospect", wonP.id, { recipeKey: RECIPE.GOING_COLD });
  const unrelated = await lead("Uma"); await consentTo(unrelated.person.id);
  await svc.addToFollowUp(R, "lead", unrelated.id, { recipeKey: RECIPE.GOING_COLD });
  await svc.onEvent(A, { type: EVENT.PROSPECT_WON, subjectId: wonP.id, payload: {} });
  ok("FO-12b E pass/fail: won ends that prospect's run \"prospect won\", and nobody else's", (await endRun(RECIPE.GOING_COLD, wonL.person.id)).exitReason === EXIT_WORDS.WON && (await endRun(RECIPE.GOING_COLD, unrelated.person.id)).state === "RUNNING");
  // unsubscribes
  await tx((t) => consent.withdraw(t, { firmId: A, subject: { kind: "FO_PERSON", id: unrelated.person.id }, channel: "EMAIL", purpose: "MARKETING", via: "UNSUBSCRIBE", by: "system:unsubscribe" }));
  await days(8);
  const unsub = await endRun(RECIPE.GOING_COLD, unrelated.person.id);
  ok("FO-12b E pass (\"unsubscribes\"): after a withdrawal the next marketing step is skipped and the run ends \"unsubscribed\"", unsub.state === "ENDED" && unsub.exitReason === "unsubscribed", unsub);

  // ------------------------------------------------------------------------------------------- B the booking recipes (AG-2-31 rule 3)
  const ns = await lead("Nico"); await consentTo(ns.person.id);
  const offNs = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: bookingPayload(ns.person.id, null, "NO_SHOW") });
  ok("FO-12b B fail: no-show recovery is off by default: booking.no_show starts no run", offNs.started === 0 && (await runs(ns.person.id, RECIPE.NO_SHOW)).length === 0, offNs);
  await svc.setOn(R, RECIPE.NO_SHOW, true); await svc.setOn(R, RECIPE.POST_CONSULT, true);
  const onNs = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: bookingPayload(ns.person.id, null, "NO_SHOW") });
  const pc = await lead("Paz");
  const onPc = await svc.onEvent(A, { type: EVENT.BOOKING_COMPLETED, subjectId: randomUUID(), payload: bookingPayload(pc.person.id, null, "COMPLETED") });
  await clock.advance({ hours: 3 });
  ok("FO-12b B pass: switched on, booking.no_show starts no-show recovery and booking.completed the post-consult follow-up; each first (service) message goes at its time",
    onNs.started === 1 && onPc.started === 1 && (await runs(ns.person.id, RECIPE.NO_SHOW))[0].steps[0].state === "SUCCESS" && (await runs(pc.person.id, RECIPE.POST_CONSULT))[0].steps[0].state === "SUCCESS", { onNs, onPc });
  // Break round 1, M4: the same no-show delivered again (the poller re-reads a day at start-up), even after the recipe
  // was switched off and on, starts nothing: once per booking.
  const nsPayload = bookingPayload(ns.person.id, null, "NO_SHOW");
  await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: nsPayload });
  await svc.setOn(R, RECIPE.NO_SHOW, false); await svc.setOn(R, RECIPE.NO_SHOW, true);
  const replay = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: nsPayload });
  ok("FO-12b B fail (break M4): a no-show event replayed after its run ended starts no second run (one \"We missed you\")", replay.started === 0 && (await runs(ns.person.id, RECIPE.NO_SHOW)).length === 1, { replay, runs: (await runs(ns.person.id, RECIPE.NO_SHOW)).length });
  const later = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: { ...nsPayload, bookingId: randomUUID(), startsAt: "2027-01-05T15:00:00Z", endsAt: "2027-01-05T15:30:00Z" } });
  ok("FO-12b B pass: a no-show of a later booking (it ends after the last run started) starts the recovery again", later.started === 1, later);
  // Review round 2, finding 13: attendance answered 10 minutes into the meeting (before its end), then the event replayed.
  const early = await lead("Ezri"); await consentTo(early.person.id);
  const nowReal = clock.now().getTime(), earlyPayload = { ...bookingPayload(early.person.id, null, "NO_SHOW"), startsAt: new Date(nowReal - 10 * 60_000).toISOString(), endsAt: new Date(nowReal + 20 * 60_000).toISOString() };
  const e1 = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: earlyPayload });
  await svc.setOn(R, RECIPE.NO_SHOW, false); await svc.setOn(R, RECIPE.NO_SHOW, true);
  const e2 = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: earlyPayload });
  ok("FO-12b B fail (review round 2, finding 13): a no-show answered before the booking's end, replayed after a switch off and on, starts no second run", e1.started === 1 && e2.started === 0 && (await runs(early.person.id, RECIPE.NO_SHOW)).length === 1, { e1, e2 });
  // Fresh review, finding 1: a booking.scheduled replayed (the poller re-reads a day) never ends a run that began after it.
  const rb = await lead("Rhea"); await consentTo(rb.person.id);
  const bookedAt = new Date(clock.now().getTime() - 60_000);
  await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: { ...bookingPayload(rb.person.id, null, "NO_SHOW"), startsAt: new Date(clock.now().getTime() - 30 * 60_000).toISOString() } });
  const replayBooked = await svc.onEvent(A, { type: EVENT.BOOKING_SCHEDULED, subjectId: randomUUID(), payload: bookingPayload(rb.person.id, null, "SCHEDULED"), occurredAt: bookedAt });
  ok("FO-12b E fail (fresh review, finding 1): booking.scheduled from before the no-show, replayed, leaves the no-show recovery running", replayBooked.ended === 0 && (await runs(rb.person.id, RECIPE.NO_SHOW))[0]?.state === "RUNNING", replayBooked);
  const laterBooked = await svc.onEvent(A, { type: EVENT.BOOKING_SCHEDULED, subjectId: randomUUID(), payload: bookingPayload(rb.person.id, null, "SCHEDULED"), occurredAt: new Date(clock.now().getTime() + 60_000) });
  ok("FO-12b E pass: a booking made after the run began ends it \"booked\"", laterBooked.ended === 1 && (await runs(rb.person.id, RECIPE.NO_SHOW))[0]?.exitReason === EXIT_WORDS.BOOKED, laterBooked);
  // Review round 3, finding 15: both events read late (restart catch-up): the no-show at t-2 min, the booking at t-1 min,
  // both handled at t → the booking still ends the recovery (event time against event time).
  const lag = await lead("Lio"); await consentTo(lag.person.id);
  const t = clock.now().getTime();
  const lagStart = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: { ...bookingPayload(lag.person.id, null, "NO_SHOW"), startsAt: new Date(t - 40 * 60_000).toISOString() }, occurredAt: new Date(t - 2 * 60_000) });
  const lagEnd = await svc.onEvent(A, { type: EVENT.BOOKING_SCHEDULED, subjectId: randomUUID(), payload: bookingPayload(lag.person.id, null, "SCHEDULED"), occurredAt: new Date(t - 60_000) });
  const lagRun = (await runs(lag.person.id, RECIPE.NO_SHOW))[0];
  ok("FO-12b E fail (review round 3, finding 15): a rebooking read late with its no-show still ends the recovery \"booked\" (no \"please rebook\" after it)", lagStart.started === 1 && lagEnd.ended === 1 && lagRun?.state === "ENDED" && lagRun.exitReason === EXIT_WORDS.BOOKED && lagRun.startedAt.getTime() === t - 2 * 60_000, { lagStart, lagEnd, state: lagRun?.state });
  const lagReplay = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: { ...bookingPayload(lag.person.id, null, "NO_SHOW"), startsAt: new Date(t - 40 * 60_000).toISOString() }, occurredAt: new Date(t - 2 * 60_000) });
  ok("FO-12b B fail (round 3, once per booking re-checked): that no-show replayed starts no second run", lagReplay.started === 0 && (await runs(lag.person.id, RECIPE.NO_SHOW)).length === 1, lagReplay);
  await svc.setOn(R, RECIPE.NO_SHOW, true);
  const quietNs = await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: bookingPayload(imported, null, "NO_SHOW") });
  ok("FO-12b B fail (AG-2-31 §11 \"a quiet person\"): a quiet person is never enrolled, so no step is sent; the skip is logged", quietNs.started === 0 && (await runs(imported)).length === 0 && (await outboxTo(imported)).length === 0 && count("audit_event", `action = 'automation.enrol.skipped' and detail->>'subjectId' = '${imported}'`) === 1, quietNs);
  // Review round 1, finding 2: a booking with no prospect hangs the run on the person's open lead, so closing it ends the run.
  const nsLead = await lead("Nell"); await consentTo(nsLead.person.id);
  await svc.onEvent(A, { type: EVENT.BOOKING_NO_SHOW, subjectId: randomUUID(), payload: bookingPayload(nsLead.person.id, null, "NO_SHOW") });
  const nsRun = (await runs(nsLead.person.id, RECIPE.NO_SHOW))[0];
  ok("FO-12b B pass (review finding 2): no prospect → the no-show run's context is the person's open lead", nsRun?.contextKind === "lead" && nsRun.contextId === nsLead.id, nsRun);
  await leads.close(R, nsLead.id, { reasonId: sql(`select id from fo_reason where firm_id = '${A}' and kind = 'LEAD_CLOSE' and active order by sort_order limit 1`) });
  await svc.onEvent(A, { type: EVENT.LEAD_CLOSED, subjectId: nsLead.id, payload: {} });
  await days(3);
  const nsEnd = (await runs(nsLead.person.id, RECIPE.NO_SHOW))[0];
  ok("FO-12b B fail (review finding 2): the lead closed → the no-show run ends \"lead closed\" and its marketing step never goes", nsEnd.state === "ENDED" && nsEnd.exitReason === EXIT_WORDS.LEAD_CLOSED && (await outboxTo(nsLead.person.id)).filter((o) => o.class === "MARKETING").length === 0, nsEnd);

  // ------------------------------------------------------------------------------------------- P the poller
  const polled = await lead("Pia");
  sql(`update fo_lead set door = 'WEB_FORM' where id = '${polled.id}'`);
  sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${A}', '${EVENT.LEAD_CREATED}', '${polled.id}', '${JSON.stringify({ leadId: polled.id, personId: polled.person.id, door: "WEB_FORM", state: "OPEN", ownerStaffId: null, possibleMatchPersonId: null })}', now())`);
  const poll = new RecipesPoll(db, svc, () => new Date());
  const tick = await poll.tick();
  ok("FO-12b P pass: the poller hands a new lead.created from the outbox to the recipes (the thanks email's run starts)", (tick?.events ?? 0) >= 1 && (await runs(polled.person.id, RECIPE.NEW_LEAD)).length === 1, tick);
  const tick2 = await poll.tick();
  ok("FO-12b P fail: the next tick reads nothing again (the cursor moved on): still one run", tick2?.events === 0 && (await runs(polled.person.id, RECIPE.NEW_LEAD)).length === 1, tick2);
  // Review round 1, finding 6: a failed event is tried again, never passed over; after MAX_TRIES it is given up and passed.
  let calls = 0, armed = false;
  const flaky = { onEvent: async () => { if (!armed) return { started: 0, ended: 0 }; calls++; if (calls === 1) throw new Error("deadlock (test)"); return { started: 0, ended: 0 }; }, scanGoingCold: async () => ({ cold: 0, started: 0 }) } as unknown as FrontOfficeRecipes;
  const fpoll = new RecipesPoll(db, flaky, () => new Date());
  await fpoll.tick();   // sets the cursor past the rows above, as at start-up
  const ev = () => sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${A}', '${EVENT.LEAD_CLOSED}', '${randomUUID()}', '{}', now())`);
  calls = 0; armed = true; ev();
  const f1 = await fpoll.tick(), f2 = await fpoll.tick(), f3 = await fpoll.tick();
  ok("FO-12b P fail (review finding 6): an event whose handling failed is tried again next tick (handled once it works), then the cursor moves on", f1?.failed === 1 && f2?.failed === 0 && f2?.events === 1 && calls === 2 && f3?.events === 0, { f1, f2, f3, calls });
  const always = { onEvent: async () => { if (!armed) return { started: 0, ended: 0 }; calls++; throw new Error("poison (test)"); }, scanGoingCold: async () => ({ cold: 0, started: 0 }) } as unknown as FrontOfficeRecipes;
  const apoll = new RecipesPoll(db, always, () => new Date());
  armed = false; await apoll.tick(); calls = 0; armed = true; ev();
  const got = []; for (let i = 0; i < MAX_TRIES + 1; i++) got.push(await apoll.tick());
  ok("FO-12b P pass: an event that always fails is given up after MAX_TRIES and the poll goes on (no endless retry)", calls === MAX_TRIES && got.at(-1)?.events === 0, { calls, got });

  // ------------------------------------------------------------------------------------------- K the routes' keys
  const keysOf = (m: string) => (Reflect.getMetadata(PLATFORM_ACCESS, (FrontOfficeRecipesController.prototype as unknown as Record<string, object>)[m]) as { keys?: string[] } | undefined)?.keys;
  const want: Record<string, string> = { recipes: "agent/template:configure", on: "agent/template:configure", off: "agent/template:configure", step: "agent/template:configure", lead: "agent/prospect:show", prospect: "agent/prospect:show", addLead: "agent/prospect:sequence", addProspect: "agent/prospect:sequence" };
  ok("FO-12b K pass: every route declares its seeded key (template:configure, prospect:show, prospect:sequence)", Object.entries(want).every(([m, k]) => (keysOf(m) ?? []).includes(k)), { got: Object.keys(want).map((m) => keysOf(m)) });
  const readOnly = sql(`select string_agg(permission_key, ',') from platform_role_permission where role = 'READ_ONLY'`).split(",");
  ok("FO-12b K fail: a Read-only person holds neither template:configure nor prospect:sequence (403 at the guard)", !readOnly.includes("agent/template:configure") && !readOnly.includes("agent/prospect:sequence"));
} catch (e) {
  fail++;
  console.log(`FAIL  FO-12b: the check stopped — ${String((e as Error).stack ?? e).slice(0, 1500)}`);
} finally {
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the next run's dropdb */ }
  rmSync(WORK, { recursive: true, force: true });
}

function bookingPayload(personId: string, prospectId: string | null, status: string) {
  return { key: randomUUID(), bookingId: randomUUID(), sequence: 0, status, typeId: randomUUID(), staffId: randomUUID(), personId, prospectId, mode: "VIDEO", startsAt: "2026-11-03T15:00:00Z", endsAt: "2026-11-03T15:30:00Z", bookerTimeZone: "America/Toronto" };
}
console.log(`\nFO-12b lead recipes and going cold: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
