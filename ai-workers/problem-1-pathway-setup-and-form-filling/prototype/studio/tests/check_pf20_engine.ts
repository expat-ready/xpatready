// PF-20 part 1 (R1.36 "A recipe sends at its time only to people with the purpose's consent; … switching a recipe off
// stops queued sends"; AG-2-31 rules 1-8 and §11, AG-2-33, FO-12a's Done when, rev 11). Each line passes and fails:
// DW0 migration, migrate diff, walls and the database's rules · DW1 at its time: sent with consent, skipped without (the
// run goes on) · DW2 off starts no run; one run per person · DW3 a step switched off · DW4 off ends runs, cancels queued
// steps and jobs, one audit line · DW5 a withdrawal ends the run · DW6 registration · DW7 once; firms apart · DW8 off
// racing an enrolment (break M1) · DW9 a message held in the outbox is withdrawn by the off (break M2) · the input
// checks (break m1-m3) · PF-20f (part 1's follow-ups): n1 an off racing a held step's send withdraws it and counts right ·
// n2 an off and an "unsubscribed" end at once, 50 times, no deadlock · n3 an early job is queued again at its time · n4 the
// stricter class and the "no steps" refusal · n6 the engine as xr_app under PF-12's walls, a quiet person enrolled in no
// recipe, and one audit line per enrolment, skip and run end. Scratch database with every migration and the Sample firms; real MessagePort and ConsentStore with
// the local email adapter; fakeJobs on a fake clock. No server, browser or model call; US$0. Removed at the end.
//   tsx studio/tests/check_pf20_engine.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { Automation, EnrolRefused, EXIT, STEP_QUEUE, STEP_REASON, stepDueJobKey, stepJobKey } from "../api/src/platform/automation/engine.ts";
import { wallUnscopedQueries, walledPool, withFirm } from "../api/src/platform/firm-scope.ts";
import { AutomationRegistry } from "../api/src/platform/automation/registry.ts";
import { localEmail } from "../api/src/platform/messages/channels/email/local.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { channelsOf } from "../api/src/platform/messages/send/channels.ts";
import { Messages } from "../api/src/platform/messages/send/messages.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { fakeAlerts } from "../ports/alert.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { MessageRefused } from "../ports/messages.ts";
import type { AuditPort } from "../ports/audit.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf20_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`, WORK = join(STUDIO, "var", `pf20-check-${process.pid}`);
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const refused = (q: string, re: RegExp) => { try { execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: "pipe" }); return false; } catch (e) { return re.test(String((e as { stderr?: string }).stderr ?? e)); } };
const uuid = () => crypto.randomUUID(), box = (w: string) => `pf20.${w}.${uuid().slice(0, 6)}@example.com`;

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
try {
  // ------------------------------------------------------------------------------------------- DW0 the migration
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(URL)} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  ok("PF-20 DW0 pass: prisma migrate diff between the fully migrated database and the schema is empty", diff.status === 0, `${diff.stdout}${diff.stderr}`.slice(0, 600));
  ok("PF-20 DW0 pass: the four auto_ tables each have PF-12's forced policy", sql(`select count(*) from pg_class c where relname in ('auto_recipe','auto_recipe_step','auto_run','auto_step_run') and relrowsecurity and relforcerowsecurity and exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'pf12_firm')`) === "4");

  await seedSampleFirms(db);
  const firmA = sql(`select id from platform_firm where key='sample-firm'`), firmB = sql(`select id from platform_firm where key='sample-solo'`);
  for (const f of [firmA, firmB]) await db.msgFirm.upsert({ where: { firmId: f }, create: { firmId: f }, update: {} });
  const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), alerts = fakeAlerts(), files = new LocalFiles(join(WORK, "files"));
  const consent = new ConsentStore(auditEvent, clock);
  const messages = new Messages({ db, consent, files, jobs, alerts: () => alerts, channels: channelsOf([["EMAIL", localEmail]]), clock });
  await messages.register();
  const registry = new AutomationRegistry();
  // PF-20f n6: the test's own quiet check for FO_PERSON (the front office registers the real one with FO-12b).
  const quietIds = new Set<string>();
  registry.registerQuiet("FO_PERSON", async (_t, _f, id) => quietIds.has(id));
  const followUp = registry.register({ module: "test", key: "test.follow_up", label: "Follow-up (Sample)", description: "Three messages over three days (Sample).", defaultOn: false, steps: [
    { delayMinutes: 60, class: "MARKETING", subject: "News from the firm (Sample)", body: "Step 1 (Sample)." },
    { delayMinutes: 24 * 60, class: "MARKETING", subject: "More news (Sample)", body: "Step 2 (Sample)." },
    { delayMinutes: 2 * 24 * 60, class: "SERVICE", subject: "Your enquiry (Sample)", body: "Step 3 (Sample)." },
  ] });
  registry.register({ module: "test", key: "test.two_steps", label: "Two steps (Sample)", description: "Two marketing messages a day apart (Sample).", defaultOn: true, steps: [
    { delayMinutes: 0, class: "MARKETING", subject: "First (Sample)", body: "First (Sample)." }, { delayMinutes: 24 * 60, class: "MARKETING", subject: "Second (Sample)", body: "Second (Sample)." },
  ] });
  registry.register({ module: "test", key: "test.ask", label: "Ask first (Sample)", description: "One message to approve, then one by itself (Sample).", defaultOn: true, steps: [
    { delayMinutes: 0, class: "SERVICE", subject: "Approve me (Sample)", body: "Ask (Sample).", mode: "ASK" }, { delayMinutes: 60, class: "SERVICE", subject: "Then me (Sample)", body: "Auto (Sample)." },
  ] });
  const auto = new Automation({ db, messages, jobs, audit: auditEvent, registry, clock });
  await auto.register();
  const tx = <T>(f: (t: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<T>) => db.$transaction(f);
  const wording = await tx((t) => consent.publishWording(t, { firmId: firmA, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:pf20" }));
  const consented = async () => {
    const p = { kind: "FO_PERSON" as const, id: uuid() };
    await tx((t) => consent.record(t, { firmId: firmA, subject: p, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
    return p;
  };
  const enrolNow = async (firmId: string, key: string, subject: { kind: "FO_PERSON"; id: string }, address: string) => {
    const r = await tx((t) => auto.enrol(t, { firmId, recipeKey: key, subject, channel: "EMAIL", address, by: "staff:pf20" }));
    if (r.started) await auto.schedule(firmId, r.stepRunIds);
    return r;
  };
  const steps = (runId: string) => db.autoStepRun.findMany({ where: { runId }, orderBy: { position: "asc" } });
  const outboxTo = (a: string) => db.msgOutbox.findMany({ where: { address: a } });

  // DW0's database rules (the engine never writes these; a second running run or a silent end are refused).
  const recipes0 = await auto.recipes(firmA);
  ok("PF-20 pass: the firm's recipes are made from the registry on first read, each as the registry says (off unless defaultOn)", recipes0.length === 3 && recipes0.find((r) => r.key === "test.follow_up")?.on === false && recipes0.find((r) => r.key === "test.two_steps")?.on === true && recipes0.find((r) => r.key === "test.follow_up")?.steps.length === 3, recipes0);

  // ------------------------------------------------------------------------------------------- DW2 off → no run
  const pOk = await consented(), pNo = { kind: "FO_PERSON" as const, id: uuid() }, aOk = box("ok"), aNo = box("no");
  const off = await enrolNow(firmA, "test.follow_up", pOk, aOk);
  ok("PF-20 DW2 fail: a person enrolled while the recipe is off → no run starts (AG-2-31 §11)", !off.started && off.reason === "recipe off" && (await db.autoRun.count()) === 0, off);
  const on = await auto.setOn(firmA, "test.follow_up", true, "staff:pf20");
  const r1 = await enrolNow(firmA, "test.follow_up", pOk, aOk), r2 = await enrolNow(firmA, "test.follow_up", pNo, aNo), again = await enrolNow(firmA, "test.follow_up", pOk, aOk);
  ok("PF-20 DW2 pass: switched on, two people are enrolled; the same person enrolled again makes no second run", on?.on === true && r1.started && r2.started && !again.started && again.reason === "already running" && again.runId === (r1.started ? r1.runId : "") && (await db.autoRun.count({ where: { firmId: firmA } })) === 2, { r1, again });
  const runOk = r1.started ? r1.runId : "", runNo = r2.started ? r2.runId : "";
  ok("PF-20 DW0 fail: the database refuses a second RUNNING run of one recipe and person, and an ENDED run without its reason",
    refused(`insert into auto_run (id, firm_id, recipe_id, subject_kind, subject_id, channel, address, enrolled_by) select gen_random_uuid(), firm_id, recipe_id, subject_kind, subject_id, channel, address, 'x' from auto_run where id = '${runOk}'`, /auto_run_one_running/)
    && refused(`update auto_run set state = 'ENDED' where id = '${runOk}'`, /auto_run_ended/));

  // ------------------------------------------------------------------------------------------- DW1 at its time, consent
  await clock.advance({ minutes: 59 });
  const before = [...await steps(runOk), ...await steps(runNo)];
  ok("PF-20 DW1 fail: before the step's time nothing is sent (every step QUEUED, no outbox row)", before.every((s) => s.state === "QUEUED") && (await outboxTo(aOk)).length === 0 && (await outboxTo(aNo)).length === 0, before.map((s) => s.state));
  await clock.advance({ minutes: 2 });
  const [s1ok] = await steps(runOk), [s1no] = await steps(runNo), sentOk = await outboxTo(aOk);
  ok("PF-20 DW1 pass: at its time the consented person's MARKETING step is SENT through the outbox (the consent that allowed it named)", s1ok.state === "SUCCESS" && !!s1ok.outboxId && sentOk.length === 1 && sentOk[0].state === "SENT" && !!sentOk[0].consentId, { s1ok, sentOk });
  ok("PF-20 DW1 fail: the person without consent is SKIPPED with the gate's reason, nothing sent, and the run goes on (still RUNNING, next step QUEUED)", s1no.state === "SKIPPED" && s1no.reason === "NO_CONSENT: MARKETING" && (await outboxTo(aNo)).every((o) => o.state === "SUPPRESSED") && (await db.autoRun.findUniqueOrThrow({ where: { id: runNo } })).state === "RUNNING" && (await steps(runNo))[1].state === "QUEUED", s1no);

  // ------------------------------------------------------------------------------------------- DW3 a step switched off
  sql(`update auto_recipe_step set mode = 'OFF' where position = 2 and recipe_id = (select recipe_id from auto_run where id = '${runOk}')`);
  await clock.advance({ days: 1 });
  const s2 = (await steps(runOk))[1];
  ok("PF-20 DW3 fail: a step switched off never sends (SKIPPED \"step switched off\", still one message to the person)", s2.state === "SKIPPED" && s2.reason === STEP_REASON.STEP_OFF && (await outboxTo(aOk)).length === 1, s2);
  const s3 = (await steps(runOk))[2];
  ok("PF-20 DW3 pass: the next step is still queued and its job waits for its time", s3.state === "QUEUED" && jobs.jobs.some((j) => j.name === STEP_QUEUE && j.key === stepJobKey(s3.id) && j.status === "waiting"), s3);

  // ------------------------------------------------------------------------------------------- DW4 switching off
  const step3 = (await steps(runOk))[2];
  const offR = await auto.setOn(firmA, "test.follow_up", false, "staff:pf20");
  const runsAfter = await db.autoRun.findMany({ where: { id: { in: [runOk, runNo] } } }), queuedAfter = await db.autoStepRun.count({ where: { runId: { in: [runOk, runNo] }, state: "QUEUED" } });
  ok("PF-20 DW4 pass: switching the recipe off ends its two runs (\"recipe switched off\") and cancels both queued last steps and their jobs",
    offR?.endedRuns === 2 && offR.cancelledSteps === 2 && runsAfter.every((r) => r.state === "ENDED" && r.exitReason === EXIT.RECIPE_OFF) && queuedAfter === 0
    && jobs.jobs.filter((j) => j.name === STEP_QUEUE && j.key === stepJobKey(step3.id)).every((j) => j.status === "cancelled"), { offR, runsAfter });
  await clock.advance({ days: 3 });
  const late = await auto.runStep(firmA, step3.id);
  ok("PF-20 DW4 fail: after the off, no queued message is sent (past its time, and its job run anyway answers CANCELLED)", late === "CANCELLED" && (await outboxTo(aOk)).length === 1 && (await db.autoStepRun.findUniqueOrThrow({ where: { id: step3.id } })).reason === STEP_REASON.RECIPE_OFF, late);
  const line = sql(`select summary from audit_event where action = 'automation.recipe.off' and entity_key = (select id::text from auto_recipe where firm_id = '${firmA}' and key = 'test.follow_up')`);
  ok("PF-20 DW4 pass: the off is one audit line naming the counts", /switched off: 2 running, 2 queued messages cancelled/.test(line), line);

  // ------------------------------------------------------------------------------------------- DW5 withdrawn → ends
  const pW = await consented(), aW = box("withdrawn");
  const rW = await enrolNow(firmA, "test.two_steps", pW, aW);
  await clock.advance({ minutes: 1 });
  await tx((t) => consent.withdraw(t, { firmId: firmA, subject: pW, channel: "EMAIL", purpose: "MARKETING", via: "UNSUBSCRIBE", by: "system:unsubscribe" }));
  await clock.advance({ days: 1, minutes: 1 });
  const runW = rW.started ? rW.runId : "", sW = await steps(runW), runWrow = await db.autoRun.findUniqueOrThrow({ where: { id: runW } });
  ok("PF-20 DW5 pass→fail: the first step went to the consented person; after the withdrawal the next step is SKIPPED (\"WITHDRAWN: MARKETING\") and the run ends \"unsubscribed\"", sW[0].state === "SUCCESS" && sW[1].state === "SKIPPED" && /^WITHDRAWN/.test(sW[1].reason ?? "") && runWrow.state === "ENDED" && runWrow.exitReason === EXIT.UNSUBSCRIBED && (await outboxTo(aW)).filter((o) => o.state === "SENT").length === 1, { sW, runWrow });

  // ------------------------------------------------------------------------------------------- DW6 registration
  let twice = "";
  try { registry.register({ ...followUp, label: "Again" }); } catch (e) { twice = (e as Error).message; }
  ok("PF-20 DW6 fail: a recipe key registered twice stops the start-up, naming the key and the modules", /test\.follow_up is registered twice \(module test, then module test\)/.test(twice), twice);
  const gone = sql(`insert into auto_recipe (id, firm_id, module, key, "on", updated_by) values (gen_random_uuid(), '${firmA}', 'gone', 'gone.recipe', true, 'seed:pf20') returning id`).split("\n")[0];
  sql(`insert into auto_recipe_step (id, firm_id, recipe_id, position, delay_minutes, class, subject, body) values (gen_random_uuid(), '${firmA}', '${gone}', 1, 0, 'SERVICE', 'Gone (Sample)', 'Gone (Sample).')`);
  const pG = { kind: "FO_PERSON" as const, id: uuid() }, aG = box("gone");
  const gRun = sql(`insert into auto_run (id, firm_id, recipe_id, subject_kind, subject_id, channel, address, enrolled_by) values (gen_random_uuid(), '${firmA}', '${gone}', 'FO_PERSON', '${pG.id}', 'EMAIL', '${aG}', 'seed:pf20') returning id`).split("\n")[0];
  const gStep = sql(`insert into auto_step_run (id, firm_id, run_id, position, due_at) values (gen_random_uuid(), '${firmA}', '${gRun}', 1, now()) returning id`).split("\n")[0];
  const gOut = await auto.runStep(firmA, gStep);
  ok("PF-20 DW6 fail: a recipe whose module no longer registers it is never run (SKIPPED \"recipe not registered\", nothing sent)", gOut === "SKIPPED" && (await db.autoStepRun.findUniqueOrThrow({ where: { id: gStep } })).reason === STEP_REASON.NOT_REGISTERED && (await outboxTo(aG)).length === 0, gOut);
  ok("PF-20 DW6 pass: an unregistered key can neither be switched nor enrolled", (await auto.setOn(firmA, "gone.recipe", false, "staff:pf20")) === null && (await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "gone.recipe", subject: pG, channel: "EMAIL", address: aG, by: "staff:pf20" }))).started === false);

  // ------------------------------------------------------------------------------------------- DW7 once; firms apart
  await auto.setOn(firmA, "test.follow_up", true, "staff:pf20");
  const pT = await consented(), aT = box("twice");
  const rT = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "test.follow_up", subject: pT, channel: "EMAIL", address: aT, by: "staff:pf20" }));
  const firstStep = rT.started ? rT.stepRunIds[0] : "";
  const early = await auto.runStep(firmA, firstStep);
  ok("PF-20 fail (break m1): a step called before its time sends nothing and stays QUEUED", early === "QUEUED" && (await outboxTo(aT)).length === 0, early);
  await clock.advance({ minutes: 61 });
  const twiceRun = [await auto.runStep(firmA, firstStep), await auto.runStep(firmA, firstStep)];
  ok("PF-20 DW7 pass: a step job run twice sends once (SUCCESS both times, one outbox row)", twiceRun.every((s) => s === "SUCCESS") && (await outboxTo(aT)).length === 1, twiceRun);
  ok("PF-20 DW7 fail: firm B reads none of firm A's runs for the person, and its own off touches none of them", (await auto.runsFor(firmB, pT)).length === 0 && (await auto.setOn(firmB, "test.follow_up", false, "staff:pf20"))?.endedRuns === 0 && (await auto.runsFor(firmA, pT))[0]?.state === "RUNNING");
  ok("PF-20 pass: \"Enrolled in\" lists the person's run with each step's state", (await auto.runsFor(firmA, pT))[0]?.steps.map((s) => s.state).join() === "SUCCESS,QUEUED,QUEUED");

  // ------------------------------------------------------------------------------------------- DW8 off races an enrolment (break M1)
  // The off's transaction is held open 1.5 s (its audit line waits); an enrolment starts 0.4 s in. Before the fix the
  // enrolment read "on" without a lock and its run outlived the off.
  const slowAudit: AuditPort<Parameters<Parameters<typeof db.$transaction>[0]>[0]> = { record: async (t, e) => { if ("action" in e && e.action === "automation.recipe.off") await new Promise((r) => setTimeout(r, 1500)); return auditEvent.record(t, e); } };
  const slow = new Automation({ db, messages, jobs, audit: slowAudit, registry, clock });
  const pR = await consented(), aR = box("race");
  const offing = slow.setOn(firmA, "test.follow_up", false, "staff:pf20");
  await new Promise((r) => setTimeout(r, 400));
  const raced = await enrolNow(firmA, "test.follow_up", pR, aR);
  await offing;
  ok("PF-20 DW8 fail (break M1): an enrolment racing a switch-off waits for it and starts no run; the recipe has none running", !raced.started && raced.reason === "recipe off" && (await auto.recipes(firmA)).find((r) => r.key === "test.follow_up")?.running === 0, { raced, recipes: await auto.recipes(firmA) });
  const offRecipe = sql(`select id from auto_recipe where firm_id = '${firmA}' and key = 'test.follow_up'`);
  const left = sql(`insert into auto_run (id, firm_id, recipe_id, subject_kind, subject_id, channel, address, enrolled_by) values (gen_random_uuid(), '${firmA}', '${offRecipe}', 'FO_PERSON', '${uuid()}', 'EMAIL', '${box("left")}', 'seed:pf20') returning id`).split("\n")[0];
  const again2 = await auto.setOn(firmA, "test.follow_up", false, "staff:pf20");
  ok("PF-20 DW8 pass: switching off a recipe already off still ends a run left running on it", again2?.endedRuns === 1 && (await db.autoRun.findUniqueOrThrow({ where: { id: left } })).exitReason === EXIT.RECIPE_OFF, again2);

  // ------------------------------------------------------------------------------------------- DW9 a held message (break M2)
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(clock.now());
  sql(`insert into msg_send_counter (firm_id, day, sent, updated_at) values ('${firmA}', '${today}', 100000, now()) on conflict (firm_id, day) do update set sent = 100000`);
  const pH = await consented(), aH = box("held");
  const rH = await enrolNow(firmA, "test.two_steps", pH, aH);
  await clock.advance({ minutes: 1 });
  const heldStep = (await steps(rH.started ? rH.runId : ""))[0], heldRow = (await outboxTo(aH))[0];
  ok("PF-20 DW9 setup: the step was handed to the outbox and its message waits there (QUEUED \"daily limit\")", heldStep.state === "SUCCESS" && heldRow?.state === "QUEUED" && heldRow.stateReason === "daily limit", { heldStep, heldRow });
  const offH = await auto.setOn(firmA, "test.two_steps", false, "staff:pf20");
  sql(`update msg_send_counter set sent = 0 where firm_id = '${firmA}' and day = '${today}'`);
  await clock.advance({ days: 2 });
  const heldAfter = await db.msgOutbox.findUniqueOrThrow({ where: { id: heldRow.id } });
  ok("PF-20 DW9 fail (break M2): switching off withdraws the waiting message (SUPPRESSED \"CANCELLED: recipe switched off\"); once the limit clears, the sweep never sends it", heldAfter.state === "SUPPRESSED" && heldAfter.stateReason === "CANCELLED: recipe switched off" && !heldAfter.sentAt && (await outboxTo(aH)).every((o) => o.state !== "SENT"), heldAfter);
  ok("PF-20 DW9 pass: the off counts the withdrawn message with the cancelled step (2 queued messages)", offH?.cancelledSteps === 2 && /switched off: 1 running, 2 queued messages cancelled/.test(sql(`select summary from audit_event where action = 'automation.recipe.off' and entity_key = (select id::text from auto_recipe where firm_id = '${firmA}' and key = 'test.two_steps')`)), offH);

  // ------------------------------------------------------------------------------------------- the engine's input (break m2, m3)
  await auto.setOn(firmA, "test.two_steps", true, "staff:pf20");
  const refusedEnrol = async (i: Partial<Parameters<typeof auto.enrol>[1]>) => tx(async (t) => {
    let why = ""; try { await auto.enrol(t, { firmId: firmA, recipeKey: "test.two_steps", subject: { kind: "FO_PERSON", id: uuid() }, channel: "EMAIL", address: box("in"), by: "staff:pf20", ...i } as Parameters<typeof auto.enrol>[1]); } catch (e) { why = e instanceof EnrolRefused ? e.message : `other: ${String(e)}`; }
    await t.$queryRaw`select 1`;   // the caller's transaction is still usable
    return why;
  });
  const whys = [await refusedEnrol({ subject: { kind: "STAFF", id: uuid() } }), await refusedEnrol({ subject: { kind: "FO_PERSON", id: "nope" } }), await refusedEnrol({ address: "not an address" }), await refusedEnrol({ channel: "WHATSAPP" })];
  ok("PF-20 fail (break m3): a staff subject, a non-uuid id, a bad address or an email on WhatsApp is refused before any SQL, and the caller's transaction goes on", whys.every((w) => w.startsWith("enrol:")), whys);
  ok("PF-20 pass: an address is kept in its one form (upper case and spaces normalised)", (await enrolNow(firmA, "test.two_steps", { kind: "FO_PERSON", id: uuid() }, "  PF20.Upper@Example.COM ")).started && (await db.autoRun.count({ where: { address: "pf20.upper@example.com" } })) === 1);
  ok("PF-20 fail (break m3): a step id that is not a uuid answers null", (await auto.runStep(firmA, "nope")) === null);
  let tab = ""; try { new AutomationRegistry().register({ module: "test", key: "test.tab", label: "Tab", description: "Tab.", defaultOn: false, steps: [{ delayMinutes: 0, class: "SERVICE", subject: "a\tb", body: "x" }] }); } catch (e) { tab = String(e); }
  let nul = ""; try { new AutomationRegistry().register({ module: "test", key: "test.nul", label: "Nul", description: "Nul.", defaultOn: false, steps: [{ delayMinutes: 0, class: "SERVICE", subject: "ok", body: "a\u0000b" }] }); } catch (e) { nul = String(e); }
  ok("PF-20 fail (break m2): the registry refuses a subject with a tab or line separator and a body with NUL", /one line/.test(tab) && /NUL/.test(nul), { tab, nul });

  // ------------------------------------------------------------------------------------------- DW10 each Conductor rule fails alone (review M2)
  const enrolBare = async (key: string, tag: string) => { const p = await consented(), a = box(tag); const r = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: key, subject: p, channel: "EMAIL", address: a, by: "staff:pf20" })); return { p, a, run: r.started ? r.runId : "", ids: r.started ? r.stepRunIds : [] }; };
  const xOff = await enrolBare("test.two_steps", "xoff");
  sql(`update auto_recipe set "on" = false where firm_id = '${firmA}' and key = 'test.two_steps'`);
  await clock.advance({ minutes: 1 });
  const xOff1 = await auto.runStep(firmA, xOff.ids[0]);
  sql(`update auto_recipe set "on" = true where firm_id = '${firmA}' and key = 'test.two_steps'`);
  await clock.advance({ days: 1, minutes: 1 });
  const xOff2 = await auto.runStep(firmA, xOff.ids[1]), xOffRun = await db.autoRun.findUniqueOrThrow({ where: { id: xOff.run } });
  ok("PF-20 DW10 fail (review M1, M2): a step whose recipe is off when its time comes is CANCELLED and ends the whole run; switched on again, its later step never sends", xOff1 === "CANCELLED" && xOffRun.state === "ENDED" && xOffRun.exitReason === EXIT.RECIPE_OFF && xOff2 === "CANCELLED" && (await outboxTo(xOff.a)).length === 0, { xOff1, xOff2, xOffRun });
  const xAsk = await enrolBare("test.ask", "xask");
  await clock.advance({ minutes: 1 });
  const ask1 = await auto.runStep(firmA, xAsk.ids[0]);
  await clock.advance({ minutes: 61 });
  const ask2 = await auto.runStep(firmA, xAsk.ids[1]);
  await jobs.runDue();
  const askRun = await db.autoRun.findUniqueOrThrow({ where: { id: xAsk.run } });
  ok("PF-20 DW10 fail (review M2): an \"Ask me first\" step waits (AWAITING_APPROVAL, nothing sent); the next automatic step still sends", ask1 === "AWAITING_APPROVAL" && ask2 === "SUCCESS" && (await outboxTo(xAsk.a)).map((o) => o.state).join() === "SENT", { ask1, ask2 });
  const askOff = await auto.setOn(firmA, "test.ask", false, "staff:pf20");
  ok("PF-20 DW10 pass (review m5): a waiting approval keeps its run open, and switching off closes it (CANCELLED)", askRun.state === "RUNNING" && askOff?.cancelledSteps === 1 && (await db.autoStepRun.findUniqueOrThrow({ where: { id: xAsk.ids[0] } })).state === "CANCELLED", { askRun, askOff });
  const xEnd = await enrolBare("test.two_steps", "xend");
  const endIds = await tx((t) => auto.endRunsFor(t, firmA, xEnd.p, "replied"));
  await auto.cancelJobs(endIds);
  await clock.advance({ minutes: 1 });
  const endStep = await auto.runStep(firmA, xEnd.ids[0]), endRun = await db.autoRun.findUniqueOrThrow({ where: { id: xEnd.run } });
  ok("PF-20 DW10 fail (review M2): a goal met (endRunsFor \"replied\") ends the run and cancels both steps; no step sends after it", endIds.length === 2 && endRun.state === "ENDED" && endRun.exitReason === "replied" && endStep === "CANCELLED" && (await outboxTo(xEnd.a)).length === 0, { endIds, endRun, endStep });
  const refusing = new Automation({ db, messages: Object.assign(Object.create(messages) as typeof messages, { send: async () => { throw new MessageRefused("the template needs the field \"name\""); } }), jobs, audit: auditEvent, registry, clock });
  const xFail = await enrolBare("test.two_steps", "xfail");
  await clock.advance({ minutes: 1 });
  const failState = await refusing.runStep(firmA, xFail.ids[0]), failRow = await db.autoStepRun.findUniqueOrThrow({ where: { id: xFail.ids[0] } });
  ok("PF-20 DW10 fail (review M2): a message the outbox refuses marks the step FAILED with its reason, nothing sent, and the run goes on", failState === "FAILED" && /needs the field/.test(failRow.reason ?? "") && (await outboxTo(xFail.a)).length === 0 && (await db.autoRun.findUniqueOrThrow({ where: { id: xFail.run } })).state === "RUNNING", failRow);

  // =========================================================================================== PF-20f: part 1's follow-ups
  const audits = (action: string, key: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and entity_key = '${key}'`));
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** The real Messages, its send held `ms` first (the Conductor keeps its locks meanwhile). */
  const slowSend = (ms: () => number) => ({ send: async (t: Parameters<typeof messages.send>[0], m: Parameters<typeof messages.send>[1]) => { await sleep(ms()); return messages.send(t, m); },
    dispatch: (f: string | null, ids: string[]) => messages.dispatch(f, ids), storedWords: (f: string, id: string) => messages.storedWords(f, id),
    withdrawQueued: (t: Parameters<typeof messages.withdrawQueued>[0], f: string, ids: string[], r: string) => messages.withdrawQueued(t, f, ids, r) }) as unknown as typeof messages;
  const holdDailyLimit = () => { const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(clock.now()); sql(`insert into msg_send_counter (firm_id, day, sent, updated_at) values ('${firmA}', '${d}', 100000, now()) on conflict (firm_id, day) do update set sent = 100000`); return d; };
  const enrolOnly = async (key: string, p: { kind: "FO_PERSON"; id: string }, a: string) => { const r = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: key, subject: p, channel: "EMAIL", address: a, by: "staff:pf20" })); return r.started ? r : (() => { throw new Error(`not enrolled: ${JSON.stringify(r)}`); })(); };
  registry.register({ module: "test", key: "test.race", label: "Race (Sample)", description: "Two marketing messages, now and in a day (Sample).", defaultOn: true, steps: [
    { delayMinutes: 0, class: "MARKETING", subject: "Now (Sample)", body: "Now (Sample)." }, { delayMinutes: 24 * 60, class: "MARKETING", subject: "Later (Sample)", body: "Later (Sample)." }] });
  registry.register({ module: "test", key: "test.unsub", label: "Unsubscribe race (Sample)", description: "Two marketing messages at once, then one a day later (Sample).", defaultOn: true, steps: [
    { delayMinutes: 0, class: "MARKETING", subject: "One (Sample)", body: "One (Sample)." }, { delayMinutes: 0, class: "MARKETING", subject: "Two (Sample)", body: "Two (Sample)." }, { delayMinutes: 24 * 60, class: "MARKETING", subject: "Three (Sample)", body: "Three (Sample)." }] });
  registry.register({ module: "test", key: "test.service", label: "Service (Sample)", description: "One service message in an hour (Sample).", defaultOn: true, steps: [{ delayMinutes: 60, class: "SERVICE", subject: "About your enquiry (Sample)", body: "Service (Sample)." }] });
  registry.register({ module: "test", key: "test.strict", label: "Now marketing (Sample)", description: "One message the module now registers as marketing (Sample).", defaultOn: true, steps: [{ delayMinutes: 0, class: "MARKETING", subject: "News (Sample)", body: "Strict (Sample)." }] });
  registry.register({ module: "test", key: "test.bare", label: "Bare (Sample)", description: "One service message (Sample).", defaultOn: true, steps: [{ delayMinutes: 0, class: "SERVICE", subject: "Bare (Sample)", body: "Bare (Sample)." }] });
  registry.register({ module: "test", key: "test.held1", label: "One held (Sample)", description: "One marketing message now (Sample).", defaultOn: true, steps: [{ delayMinutes: 0, class: "MARKETING", subject: "Only (Sample)", body: "Only (Sample)." }] });
  await auto.recipes(firmA);

  // ------------------------------------------------------------------------------------------- n1 off racing a held step's send
  // The Conductor's send is held 1 s (its run and step locked); the off starts 0.3 s in. Before n1 the off read the handed
  // steps before its UPDATE waited for the send, so the message the daily limit held stayed QUEUED and went later.
  const n1Day = holdDailyLimit();
  const pN1 = await consented(), aN1 = box("n1"), rN1 = await enrolOnly("test.race", pN1, aN1);
  const slow1 = new Automation({ db, messages: slowSend(() => 1000), jobs, audit: auditEvent, registry, clock });
  const sending = slow1.runStep(firmA, rN1.stepRunIds[0]);
  await sleep(300);
  const offN1 = await auto.setOn(firmA, "test.race", false, "staff:pf20");
  const sentN1 = await sending;
  sql(`update msg_send_counter set sent = 0 where firm_id = '${firmA}' and day = '${n1Day}'`);
  await clock.advance({ days: 2 });
  const n1Row = (await outboxTo(aN1))[0], n1Steps = await steps(rN1.runId);
  ok("PF-20f n1 fail: a switch-off while a step's message is being handed over and held by the daily limit withdraws that message (SUPPRESSED \"CANCELLED: recipe switched off\"); it is never sent",
    sentN1 === "SUCCESS" && n1Row?.state === "SUPPRESSED" && n1Row.stateReason === "CANCELLED: recipe switched off" && !n1Row.sentAt && n1Steps[1].state === "CANCELLED", { sentN1, n1Row, n1Steps: n1Steps.map((x) => x.state) });
  ok("PF-20f n1 pass: the off counts it right: 1 run ended, the later step and the withdrawn message (2 queued messages)", offN1?.endedRuns === 1 && offN1.cancelledSteps === 2, offN1);

  // ------------------------------------------------------------------------------------------- review I1: the last step
  // A one-step recipe: the Conductor sends its only step and ends the run "last step done" while the off waits for the
  // run's lock. Before I1 the off found no running run and withdrew nothing; the held message went later.
  const i1Day = holdDailyLimit();
  const pI1 = await consented(), aI1 = box("i1"), rI1 = await enrolOnly("test.held1", pI1, aI1);
  const sendingI1 = slow1.runStep(firmA, rI1.stepRunIds[0]);
  await sleep(300);
  const offI1 = await auto.setOn(firmA, "test.held1", false, "staff:pf20");
  const sentI1 = await sendingI1;
  await auto.setOn(firmA, "test.held1", true, "staff:pf20");
  const pI1b = await consented(), aI1b = box("i1b"), rI1b = await enrolOnly("test.held1", pI1b, aI1b);
  const doneI1b = await auto.runStep(firmA, rI1b.stepRunIds[0]);
  const raceOff = await auto.setOn(firmA, "test.race", false, "staff:pf20");
  const heldI1b = (await outboxTo(aI1b))[0];
  ok("PF-20f I1 pass: a run that ended \"last step done\" keeps its held message until its own recipe is switched off (another recipe's off leaves it QUEUED)",
    doneI1b === "SUCCESS" && (await db.autoRun.findUniqueOrThrow({ where: { id: rI1b.runId } })).exitReason === EXIT.FINISHED && heldI1b?.state === "QUEUED" && raceOff?.cancelledSteps === 0, { doneI1b, heldI1b: [heldI1b?.state, heldI1b?.stateReason], raceOff });
  const offI1b = await auto.setOn(firmA, "test.held1", false, "staff:pf20");
  sql(`update msg_send_counter set sent = 0 where firm_id = '${firmA}' and day = '${i1Day}'`);
  await clock.advance({ days: 2 });
  const i1Row = (await outboxTo(aI1))[0], i1bRow = (await outboxTo(aI1b))[0];
  ok("PF-20f I1 fail: switching off while the last step is being sent, or after its run ended, withdraws its held message (SUPPRESSED \"CANCELLED: recipe switched off\", never sent), counted and written in the off's line",
    sentI1 === "SUCCESS" && i1Row?.state === "SUPPRESSED" && i1Row.stateReason === "CANCELLED: recipe switched off" && !i1Row.sentAt && offI1?.endedRuns === 0 && offI1.cancelledSteps === 1
    && i1bRow?.state === "SUPPRESSED" && !i1bRow.sentAt && offI1b?.cancelledSteps === 1
    && /switched off: 0 running, 1 queued messages cancelled/.test(sql(`select string_agg(summary, ' | ') from audit_event where action = 'automation.recipe.off' and entity_key = (select id::text from auto_recipe where firm_id = '${firmA}' and key = 'test.held1')`)),
    { sentI1, offI1, offI1b, i1Row: [i1Row?.state, i1Row?.stateReason], i1bRow: [i1bRow?.state, i1bRow?.stateReason] });

  // ------------------------------------------------------------------------------------------- n2 off and "unsubscribed" at once
  // Each repeat: step 1 handed to the outbox and held by the daily limit; consent withdrawn; step 2's Conductor (its send
  // held 0-120 ms) ends the run "unsubscribed" while the off (started 0-80 ms in) ends it "recipe switched off". Before n2
  // the off held step 1's outbox row and waited on step 2, which waited on that row: a deadlock, one side rolled back.
  const n2: { errors: string[]; wrong: unknown[]; reasons: Record<string, number> } = { errors: [], wrong: [], reasons: {} };
  const slow2 = new Automation({ db, messages: slowSend(() => Math.floor(Math.random() * 120)), jobs, audit: auditEvent, registry, clock });
  for (let i = 0; i < 50; i++) {
    await auto.setOn(firmA, "test.unsub", true, "staff:pf20");
    const day = holdDailyLimit(), p = await consented(), a = box(`n2-${i}`), r = await enrolOnly("test.unsub", p, a);
    await auto.runStep(firmA, r.stepRunIds[0]);
    await tx((t) => consent.withdraw(t, { firmId: firmA, subject: p, channel: "EMAIL", purpose: "MARKETING", via: "UNSUBSCRIBE", by: "system:unsubscribe" }));
    // No clock move here: the outbox's own retry would re-check consent and suppress step 1's held message first.
    const [c, o] = await Promise.allSettled([sleep(Math.floor(Math.random() * 40)).then(() => slow2.runStep(firmA, r.stepRunIds[1])), sleep(Math.floor(Math.random() * 40)).then(() => auto.setOn(firmA, "test.unsub", false, "staff:pf20"))]);
    for (const x of [c, o]) if (x.status === "rejected") n2.errors.push(String((x.reason as Error)?.message ?? x.reason).slice(0, 160));
    const run = await db.autoRun.findUniqueOrThrow({ where: { id: r.runId } }), first = (await outboxTo(a)).find((m) => m.stateReason !== null && /^CANCELLED|daily limit/.test(m.stateReason));
    n2.reasons[run.exitReason ?? "none"] = (n2.reasons[run.exitReason ?? "none"] ?? 0) + 1;
    const offCount = o.status === "fulfilled" ? o.value?.endedRuns : -1;
    if (run.state !== "ENDED" || !(run.exitReason === EXIT.UNSUBSCRIBED || run.exitReason === EXIT.RECIPE_OFF) || offCount !== (run.exitReason === EXIT.RECIPE_OFF ? 1 : 0) || first?.state !== "SUPPRESSED"
      || (await db.autoStepRun.count({ where: { runId: r.runId, state: "QUEUED" } })) !== 0) n2.wrong.push({ i, run: [run.state, run.exitReason], offCount, first: [first?.state, first?.stateReason], all: (await outboxTo(a)).map((m) => [m.state, m.stateReason]), st: (await steps(r.runId)).map((x) => [x.state, x.reason]) });
    sql(`update msg_send_counter set sent = 0 where firm_id = '${firmA}' and day = '${day}'`);
  }
  ok("PF-20f n2 fail: a switch-off and an \"unsubscribed\" end at once, 50 times: neither side fails (no deadlock, nothing rolled back)", n2.errors.length === 0, n2.errors.slice(0, 3));
  ok("PF-20f n2 pass: every run ends once with one of the two reasons, the off counts only the run it ended, nothing stays queued and step 1's held message is withdrawn", n2.wrong.length === 0, { wrong: n2.wrong.slice(0, 3), reasons: n2.reasons });

  // ------------------------------------------------------------------------------------------- n3 an early job
  // The step's time moves 30 min after its job was queued (the job runner's clock ahead of ours): the job comes early.
  const pN3 = { kind: "FO_PERSON" as const, id: uuid() }, aN3 = box("n3"), rN3 = await enrolNow(firmA, "test.service", pN3, aN3);
  const n3Step = rN3.started ? rN3.stepRunIds[0] : "";
  sql(`update auto_step_run set due_at = due_at + interval '30 minutes' where id = '${n3Step}'`);
  await clock.advance({ minutes: 61 });
  const n3Early = await db.autoStepRun.findUniqueOrThrow({ where: { id: n3Step } }), n3Due = jobs.jobs.find((j) => j.key === stepDueJobKey(n3Step));
  ok("PF-20f n3 fail: a step job run before its time leaves the step QUEUED, sends nothing, and queues one job at the step's time",
    n3Early.state === "QUEUED" && (await outboxTo(aN3)).length === 0 && n3Due?.status === "waiting" && n3Due.runAt.getTime() === n3Early.dueAt.getTime(), { n3Early, n3Due });
  await clock.advance({ minutes: 30 });
  const n3At = await db.autoStepRun.findUniqueOrThrow({ where: { id: n3Step } });
  ok("PF-20f n3 pass: at its time it sends (SUCCESS, one message SENT)", n3At.state === "SUCCESS" && (await outboxTo(aN3)).map((o) => o.state).join() === "SENT", n3At);
  const pN3b = { kind: "FO_PERSON" as const, id: uuid() }, rN3b = await enrolNow(firmA, "test.service", pN3b, box("n3b")), n3bStep = rN3b.started ? rN3b.stepRunIds[0] : "";
  sql(`update auto_step_run set due_at = due_at + interval '30 minutes' where id = '${n3bStep}'`);
  await clock.advance({ minutes: 61 });
  sql(`update auto_step_run set due_at = due_at + interval '30 minutes' where id = '${n3bStep}'`);
  await clock.advance({ minutes: 30 });
  const n3bJob = jobs.jobs.find((j) => j.key === stepDueJobKey(n3bStep));
  ok("PF-20f n3 fail: the job queued at its time that still comes early throws, so the runner tries it again (the step stays QUEUED, never used up quietly)",
    n3bJob?.status === "failed" && /before its time/.test(n3bJob.error ?? "") && (await db.autoStepRun.findUniqueOrThrow({ where: { id: n3bStep } })).state === "QUEUED", n3bJob);
  await tx((t) => auto.endRunsFor(t, firmA, pN3b, "replied"));
  const pN3c = { kind: "FO_PERSON" as const, id: uuid() }, rN3c = await enrolNow(firmA, "test.service", pN3c, box("n3c")), n3cStep = rN3c.started ? rN3c.stepRunIds[0] : "";
  sql(`update auto_step_run set due_at = due_at + interval '30 minutes' where id = '${n3cStep}'`);
  await clock.advance({ minutes: 61 });
  const n3cEnd = await tx((t) => auto.endRunsFor(t, firmA, pN3c, "replied"));
  await auto.cancelJobs(n3cEnd);
  const pN3d = { kind: "FO_PERSON" as const, id: uuid() }, rN3d = await enrolNow(firmA, "test.service", pN3d, box("n3d")), n3dStep = rN3d.started ? rN3d.stepRunIds[0] : "";
  sql(`update auto_step_run set due_at = due_at + interval '30 minutes' where id = '${n3dStep}'`);
  await clock.advance({ minutes: 61 });
  await auto.setOn(firmA, "test.service", false, "staff:pf20");
  const n3dJob = jobs.jobs.find((j) => j.key === stepDueJobKey(n3dStep));
  await auto.setOn(firmA, "test.service", true, "staff:pf20");
  ok("PF-20f fail (review N1): switching a recipe off cancels a step's job at its time too", n3dJob?.status === "cancelled", n3dJob);
  ok("PF-20f n3 fail: ending a run cancels its step's job at its time too (no job left waiting for an ended run)", n3cEnd.length === 1 && jobs.jobs.find((j) => j.key === stepDueJobKey(n3cStep))?.status === "cancelled", jobs.jobs.find((j) => j.key === stepDueJobKey(n3cStep)));

  // ------------------------------------------------------------------------------------------- n4 stricter class; no steps
  sql(`update auto_recipe_step set class = 'SERVICE' where recipe_id = (select id from auto_recipe where firm_id = '${firmA}' and key = 'test.strict')`);
  const pN4 = { kind: "FO_PERSON" as const, id: uuid() }, aN4 = box("n4"), rN4 = await enrolOnly("test.strict", pN4, aN4);
  const n4Strict = await auto.runStep(firmA, rN4.stepRunIds[0]), n4Row = (await steps(rN4.runId))[0];
  ok("PF-20f n4 fail: a step the firm's copy calls SERVICE but its module now registers as MARKETING is held to MARKETING: without consent it is SKIPPED \"NO_CONSENT: MARKETING\", nothing sent",
    n4Strict === "SKIPPED" && n4Row.reason === "NO_CONSENT: MARKETING" && (await outboxTo(aN4)).every((o) => o.state !== "SENT"), n4Row);
  const pN4s = { kind: "FO_PERSON" as const, id: uuid() }, aN4s = box("n4s"), rN4s = await enrolOnly("test.bare", pN4s, aN4s);
  const n4s = await auto.runStep(firmA, rN4s.stepRunIds[0]);
  await jobs.runDue();
  ok("PF-20f n4 pass: a SERVICE step its module registers as SERVICE sends to the same kind of person (no marketing consent needed)", n4s === "SUCCESS" && (await outboxTo(aN4s)).map((o) => o.state).join() === "SENT", { n4s, out: (await outboxTo(aN4s)).map((o) => [o.state, o.stateReason]) });
  const pN4e = { kind: "FO_PERSON" as const, id: uuid() };
  sql(`delete from auto_recipe_step where recipe_id = (select id from auto_recipe where firm_id = '${firmA}' and key = 'test.bare')`);
  const n4Empty = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "test.bare", subject: pN4e, channel: "EMAIL", address: box("n4e"), by: "staff:pf20" }));
  ok("PF-20f n4 fail: a firm's recipe with no steps enrols no one (\"no steps\", no run, no enrolment line)", !n4Empty.started && n4Empty.reason === "no steps" && (await db.autoRun.count({ where: { subjectId: pN4e.id } })) === 0, n4Empty);

  // ------------------------------------------------------------------------------------------- n6 quiet (AG-2-59)
  const pQ = await consented(), aQ = box("quiet");
  quietIds.add(pQ.id);
  const qMkt = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "test.unsub", subject: pQ, channel: "EMAIL", address: aQ, by: "staff:pf20" }));
  await auto.setOn(firmA, "test.unsub", true, "staff:pf20");
  const qMkt2 = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "test.unsub", subject: pQ, channel: "EMAIL", address: aQ, by: "staff:pf20" }));
  const qSvc = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "test.service", subject: pQ, channel: "EMAIL", address: aQ, by: "staff:pf20" }));
  const qLines = Number(sql(`select count(*) from audit_event where action = 'automation.enrol.skipped' and detail->>'subjectId' = '${pQ.id}'`));
  ok("PF-20f n6 fail (AG-2-59 rules 2, 17; AG-2-31 rule 4): a quiet person is enrolled in neither a marketing nor a service recipe; each skip is one audit line",
    !qMkt.started && qMkt.reason === "recipe off" && !qMkt2.started && qMkt2.reason === "quiet" && !qSvc.started && qSvc.reason === "quiet" && (await db.autoRun.count({ where: { subjectId: pQ.id } })) === 0 && qLines === 2, { qMkt2, qSvc, qLines });
  quietIds.delete(pQ.id);
  const qOn = await enrolOnly("test.service", pQ, aQ);
  ok("PF-20f n6 pass: the same person, started, is enrolled", qOn.started && audits("automation.run.enrolled", qOn.runId) === 1);
  quietIds.add(pQ.id);
  await clock.advance({ minutes: 61 });
  await auto.runStep(firmA, qOn.stepRunIds[0]);
  const qStep = (await steps(qOn.runId))[0];
  ok("PF-20f n6 fail (AG-2-31 rule 5): a person made quiet after enrolment gets no step (SKIPPED \"QUIET: not started\", one skip line, nothing sent)",
    qStep.state === "SKIPPED" && qStep.reason === STEP_REASON.QUIET && audits("automation.step.skipped", qStep.id) === 1 && (await outboxTo(aQ)).length === 0, qStep);
  quietIds.delete(pQ.id);
  const party = { kind: "CASE_PARTY" as const, id: uuid() };
  const noCheck = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "test.service", subject: party, channel: "EMAIL", address: box("party"), by: "staff:pf20" }));
  ok("PF-20f n6 fail: a kind of person no module answers for (no quiet check registered) is never enrolled (fail closed)", !noCheck.started && noCheck.reason === "quiet state unknown", noCheck);
  let longWhy = ""; try { await tx((t) => auto.endRunsFor(t, firmA, pQ, "x".repeat(700))); } catch (e) { longWhy = String(e); }
  let lineWhy = ""; try { await tx((t) => auto.endRunsFor(t, firmA, pQ, "replied\nand more")); } catch (e) { lineWhy = String(e); }
  ok("PF-20f fail (review N2): a goal's reason longer than 200 characters or on two lines is refused, named, before any SQL", /endRunsFor: the reason must be one line/.test(longWhy) && /endRunsFor: the reason must be one line/.test(lineWhy), { longWhy, lineWhy });
  registry.registerQuiet("CASE_PARTY", async () => undefined as unknown as boolean);
  const unsure = await tx((t) => auto.enrol(t, { firmId: firmA, recipeKey: "test.service", subject: party, channel: "EMAIL", address: box("party2"), by: "staff:pf20" }));
  ok("PF-20f fail (review N3): a quiet check that answers neither true nor false (the person not found) counts as unknown, never as started", !unsure.started && unsure.reason === "quiet state unknown", unsure);
  let twiceQ = ""; try { registry.registerQuiet("FO_PERSON", async () => false); } catch (e) { twiceQ = String(e); }
  ok("PF-20f n6 fail: a second quiet check for one kind stops the start-up", /registered twice/.test(twiceQ), twiceQ);

  // ------------------------------------------------------------------------------------------- n6 audit lines
  const sentStep = s1ok.id, skippedStep = s1no.id, still = await enrolOnly("test.service", { kind: "FO_PERSON", id: uuid() }, box("still"));
  ok("PF-20f n6 pass: each enrolment wrote one line (the first two runs), each skip one (the person without consent), each run's end one (the off, \"unsubscribed\", the last step done)",
    audits("automation.run.enrolled", runOk) === 1 && audits("automation.run.enrolled", runNo) === 1 && audits("automation.step.skipped", skippedStep) === 1
    && audits("automation.run.ended", runOk) === 1 && audits("automation.run.ended", runW) === 1 && /unsubscribed/.test(sql(`select summary from audit_event where action = 'automation.run.ended' and entity_key = '${runW}'`))
    && audits("automation.run.ended", qOn.runId) === 1 && /last step done/.test(sql(`select summary from audit_event where action = 'automation.run.ended' and entity_key = '${qOn.runId}'`)),
    sql(`select action, entity_key, summary from audit_event where action like 'automation.%' and entity_key in ('${runOk}','${runNo}','${skippedStep}','${runW}','${qOn.runId}')`));
  ok("PF-20f n6 fail: a step sent writes no skip line, an enrolment refused (recipe off) no enrolment line, and a run still running no end line",
    audits("automation.step.skipped", sentStep) === 0 && Number(sql(`select count(*) from audit_event where action = 'automation.run.enrolled' and detail->>'subjectId' = '${pR.id}'`)) === 0 && audits("automation.run.enrolled", still.runId) === 1 && audits("automation.run.ended", still.runId) === 0,
    [audits("automation.step.skipped", sentStep), sql(`select count(*) from audit_event where action = 'automation.run.enrolled' and detail->>'subjectId' = '${pR.id}'`), audits("automation.run.ended", still.runId)]);

  // ------------------------------------------------------------------------------------------- n6 the engine as xr_app (PF-12)
  const walled = new PrismaClient({ adapter: new PrismaPg(walledPool(URL)) });
  try {
    const wJobs = fakeJobs(clock);
    const wMessages = new Messages({ db: walled, consent, files, jobs: wJobs, alerts: () => alerts, channels: channelsOf([["EMAIL", localEmail]]), clock });
    await wMessages.register();
    const wAuto = new Automation({ db: walled, messages: wMessages, jobs: wJobs, audit: auditEvent, registry, clock });
    await wAuto.register();
    ok("PF-20f n6 setup: the walled client is xr_app", (await withFirm(firmA, () => walled.$queryRaw<{ u: string }[]>`select current_user as u`))[0]?.u === "xr_app");
    const pX = await consented(), aX = box("xr-app");
    const wOn = await wAuto.setOn(firmA, "test.race", true, "staff:pf20");
    const wR = await withFirm(firmA, () => walled.$transaction((t) => wAuto.enrol(t, { firmId: firmA, recipeKey: "test.race", subject: pX, channel: "EMAIL", address: aX, by: "staff:pf20" })));
    if (wR.started) await wAuto.schedule(firmA, wR.stepRunIds);
    await clock.advance({ minutes: 1 });
    const wSteps = wR.started ? await steps(wR.runId) : [];
    const wOff = await wAuto.setOn(firmA, "test.race", false, "staff:pf20");
    ok("PF-20f n6 pass: as xr_app under the firm's walls the engine switches on, enrols, sends at its time (SENT) and switches off (the run ended, the later step cancelled)",
      wOn?.on === true && wR.started && wSteps[0]?.state === "SUCCESS" && (await outboxTo(aX)).map((o) => o.state).join() === "SENT" && wOff?.endedRuns === 1 && wOff.cancelledSteps === 1, { wOn, wR, wSteps: wSteps.map((x) => x.state), wOff });
    wallUnscopedQueries();   // as the API server does at start-up (FirmWallsInterceptor): a query with no firm reads nothing
    let outside = "";
    try { await walled.$transaction((t) => wAuto.enrol(t, { firmId: firmA, recipeKey: "test.race", subject: { kind: "FO_PERSON", id: uuid() }, channel: "EMAIL", address: box("outside"), by: "staff:pf20" })); } catch (e) { outside = String(e); }
    const fromB = await withFirm(firmB, () => walled.autoRun.count({ where: { firmId: firmA } }));
    ok("PF-20f n6 fail: a direct call outside the firm's walls is refused (an enrolment with no firm: the row rule refuses it), firm B reads none of firm A's runs and cannot run firm A's step",
      /row-level security|violates/i.test(outside) && fromB === 0 && (await wAuto.runStep(firmB, wSteps[1]?.id ?? uuid())) === null && (await wAuto.runsFor(firmB, pX)).length === 0, { outside: outside.slice(0, 300), fromB });
  } finally { await walled.$disconnect().catch(() => undefined); }
} finally {
  await db.$disconnect().catch(() => undefined);
  spawnSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB], { stdio: "ignore" });
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
