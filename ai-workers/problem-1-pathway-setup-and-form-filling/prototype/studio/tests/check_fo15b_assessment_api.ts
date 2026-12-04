// FO-15b (R1.106 AS-1 on the lead; BACKLOG row FO-15b; P-577, P-584 (7); the tech lead's answers on FO-15a: erasure,
// merge chain, prospect check): the lead's assessment API on EligibilityPort's fake. Named cases DW1-DW14, each with a
// passing and a failing case. One scratch database (every migration, PF-3's and FO-1a's Sample seeds); a Nest app built
// from the feature's own controller beside PF-4's guard and the local sign-in stand-in, with the port's fake bound
// (Sample releases: invented keys and rules, no immigration value, AGENTS rule 4); Engage and Convert through the sales
// services; the erasure through the daily job, as the app (PF-12's walls). No browser, no model call (US$0). Dropped at
// the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo15b_assessment_api.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = "20261204120000_shared__fo15b_assessment_erasure";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo15b_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const one = (q: string) => sql(q).split("\n")[0];
const tried = (q: string) => { try { sql(q); return "changed"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; } };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const all = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
for (const d of all) execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL_;
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");
const { EVERYONE_SEES_ALL, writeSetting } = await import("../api/src/platform/settings.ts");
const { auditEvent, platformAuditWorkspaceId } = await import("../api/src/platform/audit/audit-event.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { Leads } = await import("../api/src/front-office/sales/leads.ts");
const { Prospects } = await import("../api/src/front-office/sales/prospects.ts");
const { clearingConflicts } = await import("./lib/conflict-clear.ts");
const { EVENT, ProspectWonPayload } = await import("../ports/events.ts");
const { fakeEligibility, SAMPLE_RELEASES } = await import("../ports/fakes/eligibility.fake.ts");
const { Assessments, ELIGIBILITY_PORT } = await import("../api/src/front-office/assessment/service.ts");
const { badgeOf } = await import("../api/src/front-office/assessment/badge.ts");
const feature = (await import("../api/src/features/front-office-assessment.ts")).default;
const { oneQueryPerCaller, walledPool } = await import("../api/src/platform/firm-scope.ts");
const { ErasureRegistry } = await import("../api/src/platform/erasure/registry.ts");
const { Erasure } = await import("../api/src/platform/erasure/service.ts");
const { PlatSwitches } = await import("../api/src/platform/switches/service.ts");
const { PgLegalHolds } = await import("../api/src/platform/register/holds/adapter.ts");
const eraseFeature = (await import("../api/src/features/front-office-erasure.ts")).default;
type StaffContext = import("../api/src/platform/identity/keys.ts").StaffContext;

const apps: { close(): Promise<void> }[] = [];
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
try {
  await seedSampleFirms(owner); await seedSampleFirmsFrontOffice(owner);
  const db = new Db();
  const A = one(`select id from platform_firm where key='sample-firm'`), B = one(`select id from platform_firm where key='sample-solo'`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: false, by: "seed:fo15b", workspaceId: await platformAuditWorkspaceId(db as never) });
  const sid = (actor: string) => one(`select id from platform_staff where actor_id='${actor}'`);
  const local = new LocalIdentity("fo15b-check-signing-key-0123456789abcdef", () => Date.now());
  const tok = (staffId: string) => local.issue(staffId, { authTimeMs: Date.now() - 60_000, secondStep: true });
  const ctxOf = (actorId: string): StaffContext => {
    const [id, firmId] = one(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = one(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = one(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey: firmId === A ? "sample-firm" : "sample-solo", roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = { id: sid("user-R"), token: tok(sid("user-R")) }, O = { id: sid("user-O"), token: tok(sid("user-O")) }, S = { id: sid("user-S"), token: tok(sid("user-S")) };
  const roleOf = (id: string) => one(`select string_agg(role::text, ',' order by role) from platform_role_grant where staff_id = '${id}'`);

  // The fake's two Sample releases, with ids and hashes as the configurator's (a uuid; a sha256), so the rows store them.
  const releases = SAMPLE_RELEASES.map((r, i) => ({ ...r, release_id: `00000000-0000-4000-a000-00000000000${i + 1}`, content_hash: String(i + 1).repeat(64) }));
  const [VISIT, POINTS] = releases.map((r) => r.release_id);
  const port = fakeEligibility(releases);

  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: { now: () => Date.now() } }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: ELIGIBILITY_PORT, useValue: port }, Assessments];
  @Module({ controllers: feature.controllers as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: process.env.FO15B_LOG ? ["error"] : false });
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/front-office/people`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other suites
  const call = async (method: string, path: string, token: string, body?: unknown): Promise<{ status: number; body: any; text: string }> => {
    const r = await fetch(`${BASE}/${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: b, text };
  };

  let n = 1;
  const u = () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  const person = (ownerId: string | null, given: string, firm = A) => {
    const id = u();
    sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${id}', '${firm}', '${given}', 'Sample', '${given.toLowerCase().replace(/ /g, ".")}.${n}@example.com', 'test', now());
      insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values ('${u()}', '${firm}', '${id}', 'MANUAL', 'WEBSITE', ${ownerId ? `'${ownerId}'` : "null"}, 'test', now())`);
    return id;
  };
  const rows = (p: string) => Number(one(`select count(*) from fo_assessment where person_id = '${p}'`));
  const full = { facts: [{ role: "principal", key: "sample.travel_document", value: true }, { role: "principal", key: "sample.ties_reviewed", value: true },
    { role: "principal", key: "sample.work_years", value: 1 }, { role: "principal", key: "sample.language_level", value: "sample_mid" }] };

  // ---------------------------------------------------------------------------------------------- DW0: the migration
  ok(`FO-15b DW0 pass: its migration has its own stamp, after FO-15a's (newest before: ${all.filter((d) => d < NEW).at(-1)})`, all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1 && NEW > "20261204060000_shared__fo15a_assessment_record");
  ok("FO-15b DW0: the catalogue already holds the keys: a Case Officer runs and views, cannot override or review; the Owner all four (PF-3's seed, P-601 (1))",
    one(`select string_agg(permission_key, ',' order by permission_key) from platform_role_permission where role = 'CASE_OFFICER' and permission_key like 'agent/assessment:%'`) === "agent/assessment:run,agent/assessment:view"
    && one(`select count(*) from platform_role_permission where role = 'OWNER' and permission_key in ('agent/assessment:view', 'agent/assessment:run', 'agent/assessment:override', 'agent/assessment:review')`) === "4"
    && roleOf(O.id).includes("CASE_OFFICER") && !roleOf(O.id).includes("OWNER"), { o: roleOf(O.id) });

  // ---------------------------------------------------------------------------------------------- DW1: one frozen row per release
  const P1 = person(R.id, "Client A");
  const put1 = await call("PUT", `${P1}/assessment/facts`, R.token, full);
  const listed = await call("GET", `${P1}/assessment/assessable`, R.token);
  const run1 = await call("POST", `${P1}/assessment/run`, R.token, { release_ids: [VISIT, POINTS] });
  const stored = sql(`select release_id || ':' || content_hash || ':' || run_type from fo_assessment where person_id = '${P1}' order by release_id`).split("\n");
  ok("FO-15b DW1 pass: the assessable list is the port's; a run of two releases → 201, one frozen row per release with the fake's rules_version (release id and hash), MANUAL, the disclaimer stamped (en-CA)",
    put1.status === 200 && listed.status === 200 && listed.body.releases.length === 2 && run1.status === 201 && run1.body.assessments.length === 2
    && stored.join() === `${VISIT}:${"1".repeat(64)}:MANUAL,${POINTS}:${"2".repeat(64)}:MANUAL`
    && run1.body.assessments.every((a: { rules_version: { content_hash: string }; disclaimer: { text: string; locale: string } }) => /^[12]{64}$/.test(a.rules_version.content_hash) && /^Sample/.test(a.disclaimer.text) && a.disclaimer.locale === "en-CA"), { put1: put1.status, run1: run1.body, stored });
  const frozen = tried(`update fo_assessment set result = '{"outcome": "LIKELY_ELIGIBLE"}' where person_id = '${P1}'`);
  const unknown = await call("POST", `${P1}/assessment/run`, R.token, { release_ids: [VISIT, "00000000-0000-4000-a000-000000000099"] });
  ok("FO-15b DW1 fail: an unknown release in the list → 404 naming it, nothing stored (all in one transaction); a stored run cannot be changed (the trigger refuses)",
    unknown.status === 404 && unknown.body.code === "RELEASE_NOT_FOUND" && rows(P1) === 2 && /written once/.test(frozen), { unknown: unknown.body, frozen });

  // ---------------------------------------------------------------------------------------------- DW2: a missing fact
  const P2 = person(R.id, "Client B");
  await call("PUT", `${P2}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.ties_reviewed", value: true }] });
  const f2 = await call("GET", `${P2}/assessment/facts?release=${VISIT}`, R.token);
  const run2 = await call("POST", `${P2}/assessment/run`, R.token, { release_ids: [VISIT] });
  const a2 = run2.body.assessments?.[0];
  ok("FO-15b DW2 pass: a missing fact → POSSIBLY_ELIGIBLE with it named (the facts read names it too, a gap, never a zero)",
    run2.status === 201 && a2.outcome === "POSSIBLY_ELIGIBLE" && a2.missing_facts.some((m: { key: string }) => m.key === "sample.travel_document")
    && f2.status === 200 && f2.body.missing.some((m: { key: string }) => m.key === "sample.travel_document") && f2.body.facts.find((x: { key: string }) => x.key === "sample.travel_document")?.value === null, { run2: run2.body, f2: f2.body });
  const v1 = run1.body.assessments.find((a: { rules_version: { release_id: string } }) => a.rules_version.release_id === VISIT);
  ok("FO-15b DW2 fail: every fact answered → LIKELY_ELIGIBLE, nothing missing", v1?.outcome === "LIKELY_ELIGIBLE" && v1.missing_facts.length === 0, v1);

  // ---------------------------------------------------------------------------------------------- DW3: override needs a reason
  const aid1 = v1.id as string;
  const noReason = await call("POST", `${P1}/assessment/${aid1}/override`, R.token, { consultant_label: "NOT_ELIGIBLE" });
  const blank = await call("POST", `${P1}/assessment/${aid1}/override`, R.token, { consultant_label: "NOT_ELIGIBLE", reason: " \t " });
  ok("FO-15b DW3 fail: an override without a reason, or a blank one → 400 naming reason, nothing stored",
    noReason.status === 400 && noReason.body.fields?.reason && blank.status === 400 && one(`select count(*) from fo_assessment_override where assessment_id = '${aid1}'`) === "0", [noReason.body, blank.body]);
  const over = await call("POST", `${P1}/assessment/${aid1}/override`, R.token, { consultant_label: "NOT_ELIGIBLE", reason: "Sample: the consultant read the document as expired", note: "Sample note" });
  ok("FO-15b DW3 pass: with a reason → 201, stored beside the engine's result (the outcome stays LIKELY, the shown one is the override)",
    over.status === 201 && over.body.outcome === "LIKELY_ELIGIBLE" && over.body.outcome_shown === "NOT_ELIGIBLE" && over.body.overrides.length === 1 && over.body.overrides[0].from_outcome === "LIKELY_ELIGIBLE", over.body);

  // ---------------------------------------------------------------------------------------------- DW4: a junior role
  const PO = person(O.id, "Client C");
  await call("PUT", `${PO}/assessment/facts`, O.token, full);
  const oRun = await call("POST", `${PO}/assessment/run`, O.token, { release_ids: [VISIT] });
  ok("FO-15b DW4 pass: a Case Officer (junior) runs an assessment on their own lead → 201", oRun.status === 201, oRun.body);
  const oOver = await call("POST", `${PO}/assessment/${oRun.body.assessments?.[0]?.id}/override`, O.token, { consultant_label: "NOT_ELIGIBLE", reason: "Sample reason" });
  const oReview = await call("POST", `${PO}/assessment/${oRun.body.assessments?.[0]?.id}/review`, O.token, {});
  ok("FO-15b DW4 fail: the same Case Officer overriding → 403 (and reviewing → 403), nothing stored", oOver.status === 403 && oReview.status === 403 && one(`select count(*) from fo_assessment_override o join fo_assessment a on a.id = o.assessment_id where a.person_id = '${PO}'`) === "0", [oOver.status, oReview.status]);

  // ---------------------------------------------------------------------------------------------- DW6: a re-run needs a reason
  const again = await call("POST", `${P1}/assessment/run`, R.token, { release_ids: [VISIT] });
  ok("FO-15b DW6 fail: running a program again without a reason → 400 naming reason, nothing stored", again.status === 400 && again.body.fields?.reason && rows(P1) === 2, again.body);
  const rerun = await call("POST", `${P1}/assessment/run`, R.token, { release_ids: [VISIT], reason: "Sample: the person sent a new document" });
  ok("FO-15b DW6 pass: with a reason → 201, a new RERUN row with its reason; the earlier run kept", rerun.status === 201 && rerun.body.assessments[0].run_type === "RERUN" && rows(P1) === 3
    && one(`select count(*) from fo_assessment where id = '${aid1}'`) === "1", rerun.body);

  // ---------------------------------------------------------------------------------------------- DW5: override not carried (BR-12)
  const h1 = await call("GET", `${P1}/assessment/history`, R.token);
  const newVisit = h1.body.items?.find((i: { id: string }) => i.id === rerun.body.assessments[0].id), oldVisit = h1.body.items?.find((i: { id: string }) => i.id === aid1);
  ok("FO-15b DW5 pass: the re-run carries no override and is current; its badge reads the engine's LIKELY again", newVisit?.overrides.length === 0 && newVisit.current === true && newVisit.outcome_shown === "LIKELY_ELIGIBLE" && h1.body.badge.badge === "LIKELY_ELIGIBLE", { newVisit, badge: h1.body.badge });
  ok("FO-15b DW5 fail: the overridden run keeps its override, is no longer current, and history is newest first with the newest as current",
    oldVisit?.overrides.length === 1 && oldVisit.current === false && h1.body.current_id === rerun.body.assessments[0].id && h1.body.items[0].id === rerun.body.assessments[0].id, { oldVisit, current: h1.body.current_id });

  // ---------------------------------------------------------------------------------------------- DW7: the badge (three fixtures)
  const t = (m: number) => new Date(Date.UTC(2026, 11, 4, 10, m));
  const fx = {
    likely: badgeOf([{ program: "a", createdAt: t(1), outcome: "NOT_ELIGIBLE", override: null, missing: [] }, { program: "b", createdAt: t(2), outcome: "LIKELY_ELIGIBLE", override: null, missing: [] }]),
    close: badgeOf([{ program: "a", createdAt: t(1), outcome: "NOT_ELIGIBLE", override: null, missing: [] }, { program: "b", createdAt: t(2), outcome: "POSSIBLY_ELIGIBLE", override: null, missing: [{ role: "principal", key: "sample.x" }] }]),
    none: badgeOf([]),
  };
  ok("FO-15b DW7 pass: the badge on three fixtures: the best current outcome wins (LIKELY over NOT), POSSIBLY names its missing facts, no run is NOT_ASSESSED",
    fx.likely.badge === "LIKELY_ELIGIBLE" && fx.close.badge === "POSSIBLY_ELIGIBLE" && fx.close.missing[0]?.key === "sample.x" && fx.none.badge === "NOT_ASSESSED", fx);
  const superseded = badgeOf([{ program: "a", createdAt: t(1), outcome: "LIKELY_ELIGIBLE", override: null, missing: [] }, { program: "a", createdAt: t(2), outcome: "NOT_ELIGIBLE", override: null, missing: [] }]);
  const overridden = badgeOf([{ program: "a", createdAt: t(1), outcome: "LIKELY_ELIGIBLE", override: "NOT_ELIGIBLE", missing: [] }]);
  const PN = person(R.id, "Client D"), bN = await call("GET", `${PN}/assessment/badge`, R.token), b2 = await call("GET", `${P2}/assessment/badge`, R.token);
  ok("FO-15b DW7 fail: an older LIKELY run does not lift a newer NOT on the same program; an override counts; on the API, an unassessed person is NOT_ASSESSED and a POSSIBLY one names its fact",
    superseded.badge === "NOT_ELIGIBLE" && overridden.badge === "NOT_ELIGIBLE" && bN.body.badge === "NOT_ASSESSED" && b2.body.badge === "POSSIBLY_ELIGIBLE" && b2.body.missing.some((m: { key: string }) => m.key === "sample.travel_document"), { superseded, overridden, bN: bN.body, b2: b2.body });

  // ---------------------------------------------------------------------------------------------- DW8: never public (AG02-D9(3))
  // Every controller under /api/public, and every file it imports (followed through the app's own files), never reaches
  // the assessment code or its tables.
  const src = (f: string) => readFileSync(f, "utf8");
  const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.ts$/.test(e.name) ? [join(d, e.name)] : []));
  const apiFiles = files(join(STUDIO, "api", "src"));
  const publicFiles = apiFiles.filter((f) => /@Controller\("api\/(public|link|portal)\b/.test(src(f)));   // review N4: the client's own form link and portal too
  const reach = new Set<string>(), queue = [...publicFiles];
  while (queue.length) {
    const f = queue.pop()!; if (reach.has(f)) continue; reach.add(f);
    for (const m of src(f).matchAll(/from "(\.[^"]+)"/g)) { const to = resolve(dirname(f), m[1]); if (existsSync(to) && to.startsWith(join(STUDIO, "api"))) queue.push(to); }
  }
  const leaks = [...reach].filter((f) => /front-office\/assessment\//.test(f) || /\.foAssessment\w*\b|\b(FROM|JOIN|INTO|UPDATE)\s+"?fo_assessment/i.test(src(f))).map((f) => relative(STUDIO, f));
  ok(`FO-15b DW8 pass: the ${publicFiles.length} public, link and portal controllers and the ${reach.size} files they import never reach the assessment code or tables`, publicFiles.length >= 5 && leaks.length === 0, leaks);
  const prospectsReach = apiFiles.filter((f) => /front-office\/sales\/prospects\.ts$/.test(f)).some((f) => reach.has(f));
  ok("FO-15b DW8 fail (the scan finds a reach): the staff sales code that writes prospect.won does import the assessment read, and is not reached from a public controller",
    /assessment\/service\.ts/.test(src(join(STUDIO, "api", "src", "front-office", "sales", "prospects.ts"))) && !prospectsReach, { prospectsReach });

  // ---------------------------------------------------------------------------------------------- DW9, DW10: Engage, prospect.won
  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" } as never;
  const leads = new Leads(owner as never, salesPorts), pros = new Prospects(owner as never, salesPorts);
  clearingConflicts(owner as never, { prospects: Prospects.prototype });
  const Rc = ctxOf("user-R");
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:fo15b", workspaceId: await platformAuditWorkspaceId(db as never) });
  const lead = async (given: string) => (await leads.add(Rc, { requestId: globalThis.crypto.randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase().replace(/ /g, ".")}.${n++}@example.com`, source: "Phone call" })) as { id: string; person: { id: string } };
  const lNone = await lead("Client E"), lNot = await lead("Client F");
  const eNone = await pros.engage(Rc, lNone.id).then((p) => p as { id: string }, (e) => String(e));
  ok("FO-15b DW9 pass: Engage with no assessment → allowed (a prospect)", typeof eNone === "object" && !!eNone.id, eNone);
  await call("PUT", `${lNot.person.id}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.travel_document", value: false }, { role: "principal", key: "sample.ties_reviewed", value: true }] });
  const notRun = await call("POST", `${lNot.person.id}/assessment/run`, R.token, { release_ids: [VISIT] });
  const eNot = await pros.engage(Rc, lNot.id).then((p) => p as { id: string }, (e) => String(e));
  ok("FO-15b DW9 fail (never a gate): a NOT_ELIGIBLE result does not stop Engage either", notRun.body.assessments?.[0]?.outcome === "NOT_ELIGIBLE" && typeof eNot === "object" && !!eNot.id, { notRun: notRun.body, eNot });
  await pros.convert(Rc, (eNot as { id: string }).id, {});
  await pros.convert(Rc, (eNone as { id: string }).id, {});
  const wonOf = (pid: string) => ProspectWonPayload.parse(JSON.parse(one(`select payload::text from module_event where subject_id = '${pid}' and type = '${EVENT.PROSPECT_WON}'`)));
  const wNot = wonOf((eNot as { id: string }).id), wNone = wonOf((eNone as { id: string }).id);
  ok("FO-15b DW10 pass: prospect.won carries the current result with its rules_version (release and hash), the prospect, and no fact value",
    wNot.assessment?.results.length === 1 && wNot.assessment.results[0].outcome === "NOT_ELIGIBLE" && wNot.assessment.rules_version.release_id === VISIT && wNot.assessment.rules_version.content_hash === "1".repeat(64)
    && wNot.assessment.prospect_id === (eNot as { id: string }).id && !JSON.stringify(wNot.assessment).includes("travel_document\":false"), wNot.assessment);
  ok("FO-15b DW10 fail: a person never assessed → the payload's assessment is null (never a guessed result)", wNone.assessment === null, wNone.assessment);

  // ---------------------------------------------------------------------------------------------- DW11: firm walls, prospect check
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: false, by: "seed:fo15b", workspaceId: await platformAuditWorkspaceId(db as never) });
  const PB = person(S.id, "Client G", B);
  const crossReads = await Promise.all(["assessable", "history", "badge", `facts?release=${VISIT}`].map((p) => call("GET", `${P1}/assessment/${p}`, S.token)));
  const crossRun = await call("POST", `${P1}/assessment/run`, S.token, { release_ids: [VISIT], reason: "x" });
  const crossOver = await call("POST", `${P1}/assessment/${aid1}/override`, S.token, { consultant_label: "NOT_ELIGIBLE", reason: "x" });
  ok("FO-15b DW11 fail: firm B reading or writing firm A's person's assessment → 404 on every route, nothing stored",
    crossReads.every((r) => r.status === 404) && crossRun.status === 404 && crossOver.status === 404 && rows(P1) === 3, crossReads.map((r) => r.status));
  const ownB = await call("GET", `${PB}/assessment/history`, S.token);
  const otherLead = await call("GET", `${P1}/assessment/history`, O.token);
  const foreignProspect = await call("POST", `${lNone.person.id}/assessment/run`, R.token, { release_ids: [VISIT], prospect_id: (eNot as { id: string }).id });
  const ownProspect = await call("POST", `${lNone.person.id}/assessment/run`, R.token, { release_ids: [VISIT], prospect_id: (eNone as { id: string }).id });
  ok("FO-15b DW11 pass: firm B reads its own person (200); a colleague's unseen lead is 404; a prospect named on a run must be the person's (another's → 404), its own is stored",
    ownB.status === 200 && otherLead.status === 404 && foreignProspect.status === 404 && ownProspect.status === 201 && ownProspect.body.assessments[0].prospect_id === (eNone as { id: string }).id, [ownB.status, otherLead.status, foreignProspect.body, ownProspect.status]);

  // ---------------------------------------------------------------------------------------------- DW12: the merge chain, pages, out of date
  const PM = person(R.id, "Client H"), PS = person(R.id, "Client I");
  await call("PUT", `${PM}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.travel_document", value: true }, { role: "principal", key: "sample.ties_reviewed", value: false }] });
  await call("PUT", `${PS}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.ties_reviewed", value: true }] });
  const mRun = await call("POST", `${PM}/assessment/run`, R.token, { release_ids: [POINTS] });
  sql(`update fo_person set merged_into_id = '${PS}', merged_at = now() where id = '${PM}'`);
  const mFacts = await call("GET", `${PS}/assessment/facts?release=${VISIT}`, R.token), mHist = await call("GET", `${PS}/assessment/history`, R.token);
  const fv = (k: string) => mFacts.body.facts?.find((f: { key: string }) => f.key === k);
  ok("FO-15b DW12 pass (merge chain): the survivor's reads hold the merged-away record's run, and its answer for a key the survivor lacks (marked from_merged_record)",
    mHist.body.items?.some((i: { id: string }) => i.id === mRun.body.assessments?.[0]?.id) && fv("sample.travel_document")?.value === true && fv("sample.travel_document")?.from_merged_record === true, { facts: mFacts.body, hist: mHist.body.items?.length });
  ok("FO-15b DW12 fail (merge chain): for a key both hold, the survivor's own answer wins, never the merged-away one", fv("sample.ties_reviewed")?.value === true && fv("sample.ties_reviewed")?.from_merged_record === false, fv("sample.ties_reviewed"));
  const clr = await call("PUT", `${PS}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.travel_document", value: null }] });
  const afterClr = await call("GET", `${PS}/assessment/facts?release=${VISIT}`, R.token);
  ok("FO-15b DW12 fail (review I2): clearing an answer on the survivor clears the merged-away record's answer too, so it never comes back",
    clr.status === 200 && afterClr.body.facts?.find((f: { key: string }) => f.key === "sample.travel_document")?.value === null && one(`select count(*) from fo_assessment_fact where person_id = '${PM}' and key = 'sample.travel_document'`) === "0", afterClr.body);
  const pg1 = await call("GET", `${P1}/assessment/history?limit=2`, R.token), pg2 = await call("GET", `${P1}/assessment/history?limit=2&before=${pg1.body.next_before}`, R.token);
  const big = await call("GET", `${P1}/assessment/history?limit=1000`, R.token);
  ok("FO-15b DW12 pass (AG-3-40): history pages: 2 then 1, no repeat; a limit over 100 is refused (422), never an unbounded list",
    pg1.body.items.length === 2 && !!pg1.body.next_before && pg2.body.items.length === 1 && pg2.body.next_before === null && !pg2.body.items.some((i: { id: string }) => pg1.body.items.some((j: { id: string }) => j.id === i.id)) && big.status === 422, [pg1.body.next_before, pg2.body.items?.length, big.status]);
  const pointsRun = () => (h: { body: { items: { program: { combination_id: string }; out_of_date: boolean | null }[] } }) => h.body.items.find((i) => i.program.combination_id === "sample-combination-points");
  ok("FO-15b DW12 fail (out of date, AG-3-29): while the port lists no newer release, the run is not out of date", pointsRun()(await call("GET", `${P1}/assessment/history`, R.token))?.out_of_date === false);
  releases.push({ ...releases[1], release_id: "00000000-0000-4000-a000-000000000003", version: 3, content_hash: "3".repeat(64) });
  releases.splice(1, 1);
  ok("FO-15b DW12 pass (out of date): once the port lists a newer release of the program, the stored run reads out of date (worked out on read, the row unchanged)",
    pointsRun()(await call("GET", `${P1}/assessment/history`, R.token))?.out_of_date === true && one(`select count(*) from fo_assessment where person_id = '${P1}' and release_id = '${POINTS}'`) === "1");

  // ---------------------------------------------------------------------------------------------- DW13: audit lines, no fact values
  const CANARY = "FO15B-FACT-CANARY-7731";
  const auditBefore = Number(one(`select count(*) from audit_event where entity like 'fo_assessment%'`));
  await call("PUT", `${P2}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.language_level", value: CANARY }] });
  const lines = sql(`select action from audit_event where entity like 'fo_assessment%' order by id`).split("\n");
  ok("FO-15b DW13 pass: every change wrote one audit line (facts, runs, override, review): facts_set, run, overridden present",
    ["assessment.facts_set", "assessment.run", "assessment.overridden"].every((a) => lines.includes(a)) && Number(one(`select count(*) from audit_event where entity like 'fo_assessment%'`)) === auditBefore + 1, lines);
  ok("FO-15b DW13 fail: no audit line holds a fact's value (the canary) in its summary or detail (before and after are kept in detail)",
    one(`select count(*) from audit_event where (summary || coalesce(detail::text, '')) like '%${CANARY}%'`) === "0" && one(`select count(*) from fo_assessment_fact where value::text like '%${CANARY}%'`) === "1");

  // Breaker I1, I2: many answers and many releases in one call (the audit detail holds counts, never a joined list).
  const P3 = person(R.id, "Client J");
  const eight = await call("PUT", `${P3}/assessment/facts`, R.token, { facts: Array.from({ length: 8 }, (_, i) => ({ role: "principal", key: `sample.answer_number_${i}`, value: i })) });
  for (let i = 0; i < 4; i++) releases.push({ ...releases[0], combination_id: `sample-combination-extra-${i}`, name: `Sample extra ${i}`, release_id: `00000000-0000-4000-a000-00000000010${i}`, content_hash: String.fromCharCode(97 + i).repeat(64) });
  const six = await call("POST", `${P3}/assessment/run`, R.token, { release_ids: releases.map((r) => r.release_id) });
  ok("FO-15b DW13 pass (breaker I1, I2): 8 answers in one save → 200, and one run of 6 releases → 201 with 6 rows (each with one audit line for the call)",
    eight.status === 200 && six.status === 201 && rows(P3) === 6, [eight.status, six.status, six.body?.detail]);
  // Breaker N1: words the database would refuse are refused first, in words.
  const invisible = await call("POST", `${P1}/assessment/${aid1}/override`, R.token, { consultant_label: "NOT_ELIGIBLE", reason: "\u200b\u202e" });
  const nul = await call("POST", `${P1}/assessment/${aid1}/review`, R.token, { note: "Sample\u0000note" });
  const nulFact = await call("PUT", `${P3}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.answer_number_0", value: "a\u0000b" }] });
  ok("FO-15b DW13 fail (breaker N1): a reason of invisible marks only, a NUL in a note or in an answer → 400 naming the field, never a 500",
    invisible.status === 400 && invisible.body.fields?.reason && nul.status === 400 && nul.body.fields?.note && nulFact.status === 400, [invisible.status, nul.status, nulFact.status]);
  // Breaker N2: two first runs at once: one MANUAL, the other waits and is a re-run needing a reason.
  const P4 = person(R.id, "Client K");
  await call("PUT", `${P4}/assessment/facts`, R.token, full);
  const both = await Promise.all([1, 2].map(() => call("POST", `${P4}/assessment/run`, R.token, { release_ids: [VISIT] })));
  ok("FO-15b DW6 fail (breaker N2): two first runs at once never both store MANUAL without a reason: one 201, one 400",
    both.map((r) => r.status).sort().join() === "201,400" && rows(P4) === 1, both.map((r) => r.status));
  // Breaker I3: a person with 101 programs: the win's assessment carries 100 (the payload's limit) and parses.
  const { wonAssessmentOf } = await import("../api/src/front-office/assessment/service.ts");
  const { WonAssessment } = await import("../ports/events/sales.ts");
  const P5 = person(R.id, "Client L");
  sql(`insert into fo_assessment (firm_id, person_id, release_id, content_hash, result, disclaimer_text, disclaimer_locale, run_type, created_by)
    select '${A}', '${P5}', '${VISIT}', repeat('1', 64), jsonb_build_object('outcome', 'LIKELY_ELIGIBLE', 'reasons', '[]'::jsonb, 'missing_facts', '[]'::jsonb, 'rules', '[]'::jsonb, 'scores', '[]'::jsonb,
      'rules_version', jsonb_build_object('release_id', '${VISIT}', 'content_hash', repeat('1', 64)), 'disclaimer', 'Sample', 'program', jsonb_build_object('combination_id', 'sample-c-' || g, 'name', 'Sample ' || g, 'version', 1)),
      'Sample', 'en-CA', 'MANUAL', 'staff:test' from generate_series(1, 101) g`);
  const pid5 = one(`select id from fo_prospect limit 1`);
  const w101 = await owner.$transaction((tx) => wonAssessmentOf(tx as never, A, P5, pid5));
  ok("FO-15b DW10 fail (breaker I3): 101 programs never fail a win: the payload carries the newest 100 and parses", w101?.results.length === 100 && WonAssessment.safeParse(w101).success, w101?.results.length);

  // ---------------------------------------------------------------------------------------------- DW14: erasure (the tech lead's answer 1)
  // A person with answers, a re-run with a reason, an override and a review, written directly (no audit line, so only
  // the assessment rows could keep the request open); erased through the daily job as the app.
  const E = u();
  sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${E}', '${A}', 'Client', 'Erase', 'client.erase@example.com', 'test', now());
    insert into fo_assessment_fact (firm_id, person_id, role, key, value, set_by) values ('${A}', '${E}', 'PRINCIPAL', 'sample.travel_document', 'true', 'staff:test');
    insert into fo_assessment (id, firm_id, person_id, release_id, content_hash, result, disclaimer_text, disclaimer_locale, run_type, reason, created_by)
      values ('${u()}', '${A}', '${E}', '${VISIT}', '${"1".repeat(64)}', '{"outcome": "LIKELY_ELIGIBLE", "words": "Sample words"}', 'Sample disclaimer', 'en-CA', 'RERUN', 'Sample: the client told us about a new job', 'staff:test')`);
  const EA = one(`select id from fo_assessment where person_id = '${E}'`);
  sql(`insert into fo_assessment_override (firm_id, assessment_id, program, from_outcome, consultant_label, note, reason, by) values ('${A}', '${EA}', 'sample-combination-visit', 'LIKELY_ELIGIBLE', 'NOT_ELIGIBLE', 'Sample note', 'Sample reason', 'staff:test');
    insert into fo_assessment_review (firm_id, assessment_id, reviewer, note) values ('${A}', '${EA}', 'staff:test', 'Sample review note')`);
  // Review I1, breaker I4: a person whose run, re-run reason, override and review were made through the API (so with audit lines).
  const W = { r: "FO15B-WORDS-RERUN", o: "FO15B-WORDS-OVERRIDE", n: "FO15B-WORDS-NOTE", v: "FO15B-WORDS-REVIEW" };
  const E2 = person(R.id, "Client M");
  await call("PUT", `${E2}/assessment/facts`, R.token, full);
  await call("POST", `${E2}/assessment/run`, R.token, { release_ids: [VISIT] });
  const e2run = await call("POST", `${E2}/assessment/run`, R.token, { release_ids: [VISIT], reason: W.r });
  const e2aid = e2run.body.assessments?.[0]?.id;
  const e2o = await call("POST", `${E2}/assessment/${e2aid}/override`, R.token, { consultant_label: "NOT_ELIGIBLE", reason: W.o, note: W.n });
  const e2v = await call("POST", `${E2}/assessment/${e2aid}/review`, R.token, { note: W.v });
  const wordsIn = (t: string) => one(`select count(*) from ${t} where ${t === "audit_event" ? "summary || coalesce(detail::text, '')" : "payload::text"} like any (array['%${W.r}%', '%${W.o}%', '%${W.n}%', '%${W.v}%'])`);
  ok("FO-15b DW14 pass (review I1): the reasons and notes typed on a run, an override and a review are never written into an audit line",
    e2run.status === 201 && e2o.status === 201 && e2v.status === 201 && wordsIn("audit_event") === "0" && one(`select count(*) from fo_assessment_override where reason = '${W.o}'`) === "1", [e2run.status, e2o.status, e2v.status, wordsIn("audit_event")]);
  const outside = tried(`begin; set local role xr_app; select set_config('app.firm_id', '${A}', true); update fo_assessment set result = '{"erased": true}', reason = 'Erased.' where id = '${EA}'; commit`);
  ok("FO-15b DW14 fail: outside a claimed erasure the app cannot replace a result (the trigger refuses), the row unchanged",
    outside !== "changed" && one(`select result->>'words' from fo_assessment where id = '${EA}'`) === "Sample words", outside);
  const appDb = new PrismaClient({ adapter: new PrismaPg(walledPool(URL_), { disposeExternalPool: true }) });
  oneQueryPerCaller(appDb);
  try {
    const registry = new ErasureRegistry();
    (eraseFeature.providers[0] as { useFactory: (r: InstanceType<typeof ErasureRegistry>) => boolean }).useFactory(registry);
    const clock = new (class extends PlatformClock { t = Date.now() + 8 * 86_400_000; override now() { return this.t; } })();
    const noAudit = { audit: async () => undefined };
    const job = new Erasure(appDb as never, noAudit as never, clock, new PlatSwitches(appDb as never, noAudit as never), registry, new PgLegalHolds());
    const req = one(`insert into plat_data_request (id, type, received_on, target_date, firm_id, person_id, requester_name, requester_email, recorded_by)
      values (gen_random_uuid(), 'DELETION', current_date - 10, current_date + 20, '${A}', '${E}', 'Sample Requester', 'requester.fo15b@example.com', 'staff:seed') returning id`);
    one(`select plat_data_request_erasure_approve('${req}', current_date - 3, 'staff:seed')`);
    const req2 = one(`insert into plat_data_request (id, type, received_on, target_date, firm_id, person_id, requester_name, requester_email, recorded_by)
      values (gen_random_uuid(), 'DELETION', current_date - 10, current_date + 20, '${A}', '${E2}', 'Sample Requester', 'requester2.fo15b@example.com', 'staff:seed') returning id`);
    one(`select plat_data_request_erasure_approve('${req2}', current_date - 3, 'staff:seed')`);
    await job.run();
    const steps2 = sql(`select string_agg(note, ' | ') from plat_data_request_event where request_id = '${req2}'`);
    ok("FO-15b DW14 pass (review I1, breaker I4): erased through the API path, none of the typed words is left anywhere (runs, overrides, reviews, audit lines); the activity log lines keyed on the runs are counted as kept, never silently",
      wordsIn("audit_event") === "0" && one(`select count(*) from fo_assessment a left join fo_assessment_override o on o.assessment_id = a.id left join fo_assessment_review v on v.assessment_id = a.id
        where a.person_id = '${E2}' and (a.reason like 'FO15B%' or o.reason like 'FO15B%' or o.note is not null or v.note is not null or a.result <> '{"erased": true}')`) === "0" && /activity log lines/.test(steps2), steps2);
    const after = one(`select concat_ws('|', (select count(*) from fo_assessment_fact where person_id = '${E}'), (select result::text from fo_assessment where id = '${EA}'), (select reason from fo_assessment where id = '${EA}'),
      (select coalesce(note, 'null') || ':' || reason || ':' || consultant_label from fo_assessment_override where assessment_id = '${EA}'), (select coalesce(note, 'null') from fo_assessment_review where assessment_id = '${EA}'),
      (select run_type::text || ':' || release_id from fo_assessment where id = '${EA}'))`);
    const status = one(`select status::text from plat_data_request where id = '${req}'`), steps = sql(`select string_agg(note, ' | ') from plat_data_request_event where request_id = '${req}'`);
    ok("FO-15b DW14 pass: through the daily job the answers are deleted, the result replaced, the re-run's reason, the override's and review's words cleared (outcome labels and provenance kept); the request COMPLETED, no assessment class kept",
      after === `0|{"erased": true}|Erased.|null:Erased.:NOT_ELIGIBLE|null|RERUN:${VISIT}` && status === "COMPLETED" && !/assessment/i.test(steps.replace(/Cleared:[^|]*/g, "")), { after, status, steps });
  } finally { await appDb.$disconnect(); }
} catch (e) {
  fail++; console.log(`FAIL  FO-15b: the suite stopped — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
}
console.log(`\nFO-15b: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
