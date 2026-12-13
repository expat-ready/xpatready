// CP9-2 (GJ7, R1.98; BACKLOG CP9-2; AG-15-10, -12, -13; concept screens/CP-9-employer-portal BR-7, BR-10, BR-11, §7 Q2): a
// company's contacts as portal users, each rule with a pass and a fail. S1 the primary contact → PENDING_ACTIVATION with a
// PRIMARY seat. S2 an additional seat with the extra off → 403 naming the extra; on → invited. S3 a contact of a company with
// no LMIA file → 422. S4 revoke the company → every seat REVOKED, a seat-only live session refused at once, a person who is
// also an individual client keeps theirs and their own case; the seat rule answers 403 SEAT_REVOKED (SEAT_SUSPENDED when
// paused). S5 keys, another firm, the audit lines. S6 an individual principal's invite still passes (PF-4pw's path).
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app of PF-4's, PF-4p's, PF-4pw's
// and this feature's classes, with the real MessagePort (local channel, the real consent gate). Until CS-98b the LMIA file
// is a seeded COMPANY case_client with one case (the row's own note). US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp9_2_company_seats.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cp92_scratch_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(DB, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

type Seat = { seatId: string; contactId: string; personId: string; kind: string; status: string; scope: string; accountStatus: string };
type Body = { code?: string; detail?: string; extra?: string; sent?: boolean; message?: string | null; status?: unknown; extraOn?: boolean; seats: Seat[]; [k: string]: unknown };
type Res = { status: number; body: Body; text: string };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body = { seats: [] } as unknown as Body; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body, text };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";   // PF-24w: required, no default
process.env.STUDIO_PUBLIC_URL = "http://portal.example.test";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
// The seat module first: it registers the extra's setting, which the seed's definition sync then writes.
const seatsFeature = (await import("../api/src/features/platform-company-seats.ts")).default;
const { CompanySeatsController, CORPORATE_SEATS_EXTRA, EXTRA_KEY, seatAccess } = await import("../api/src/platform/client-identity/staff/company-seats.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { CLIENT_IDENTITY_PORT, ClientIdentity } = await import("../api/src/platform/client-identity/service.ts");
const { ClientGuard } = await import("../api/src/platform/client-identity/guard.ts");
const { PortalController } = await import("../api/src/platform/client-identity/routes.ts");
const accessFeature = (await import("../api/src/features/platform-client-portal-access.ts")).default;
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { localEmail } = await import("../api/src/platform/messages/channels/email/local.ts");
const { channelsOf } = await import("../api/src/platform/messages/send/channels.ts");
const { Messages, fileKeyOf } = await import("../api/src/platform/messages/send/messages.ts");
const { MESSAGE_PORT } = await import("../api/src/features/platform-messages.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemStaffAccess } = await import("../api/src/platform/system-identity/staff.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity, systemIdentityPortFromConfig } = await import("../api/src/platform/system-identity/service.ts");
const { fakeAlerts } = await import("../ports/alert.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");

const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const SIGNING = "cp92-shared-local-secret-0123456789abcdef";
const apps: { close(): Promise<void> }[] = [];
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const W = randomUUID(), CMB = randomUUID();
  // Firm A: company CO (the client of an LMIA file) with contacts: Primary (seat-only), Hr (also an individual client with
  // their own case), Other (seat-only), Late (seat-only, never activates); company NO (no file) with its primary contact
  // Nofile; company NP (a file, no PRIMARY contact). Principal Ind: an individual client, no company. Firm B: its own company.
  const [CO, NO, NP, CB] = Array.from({ length: 4 }, () => randomUUID());
  const [PP, PH, PO, PL, PN, PI, PB] = Array.from({ length: 7 }, () => randomUUID());
  const [KP, KH, KO, KL, KN, KB] = Array.from({ length: 6 }, () => randomUUID());
  const people: [string, string, string, string][] = [[PP, FA, "Primary", "primary.co@example.test"], [PH, FA, "Hr", "hr.co@example.test"], [PO, FA, "Other", "other.co@example.test"],
    [PL, FA, "Late", "late.co@example.test"], [PN, FA, "Nofile", "nofile@example.test"], [PI, FA, "Ind", "ind@example.test"], [PB, FB, "B", "primary.b@example.test"]];
  let n = 0;
  const caseOf = (firm: string, key: string, kind: "PERSON" | "COMPANY", subject: string) => {
    const k = randomUUID(); n++;
    return `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, ${kind === "PERSON" ? "fo_person_id" : "fo_company_id"}, created_by) values ('${k}', '${W}', '${key}', '${firm}', ${n}, 'Sample client', '${kind}', '${subject}', 'seed:cp92');
      insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${randomUUID()}', '${W}', '${CMB}', 'user-P', 'seed:cp92', 'C-2026-${String(n).padStart(5, "0")}', '${k}', '${key}', '${firm}', now(), 'OPEN');`;
  };
  sql(`set session_replication_role = replica;
    insert into fo_sales_setup (firm_id) values ('${FA}'), ('${FB}');
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ${people.map(([id, f, nm, e]) => `('${id}', '${f}', 'Contact', '${nm}', '${e}', 'seed:cp92', now())`).join(", ")};
    insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${CO}', '${FA}', 'Sample Employer CO', 'sample employer co', 'seed:cp92', now()),
      ('${NO}', '${FA}', 'Sample Employer NO', 'sample employer no', 'seed:cp92', now()), ('${NP}', '${FA}', 'Sample Employer NP', 'sample employer np', 'seed:cp92', now()),
      ('${CB}', '${FB}', 'Sample Employer B', 'sample employer b', 'seed:cp92', now());
    insert into fo_company_contact (id, firm_id, company_id, person_id, role, created_by) values ('${KP}', '${FA}', '${CO}', '${PP}', 'PRIMARY', 'seed:cp92'), ('${KH}', '${FA}', '${CO}', '${PH}', 'HR', 'seed:cp92'),
      ('${KO}', '${FA}', '${CO}', '${PO}', 'OTHER', 'seed:cp92'), ('${KL}', '${FA}', '${CO}', '${PL}', 'SIGNATORY', 'seed:cp92'), ('${KN}', '${FA}', '${NO}', '${PN}', 'PRIMARY', 'seed:cp92'),
      ('${KB}', '${FB}', '${CB}', '${PB}', 'PRIMARY', 'seed:cp92');
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'cp92', 'Sample LMIA', '[]', 'seed:cp92');
    ${caseOf(FA, "sample-firm", "COMPANY", CO)} ${caseOf(FA, "sample-firm", "COMPANY", NP)} ${caseOf(FA, "sample-firm", "PERSON", PH)} ${caseOf(FA, "sample-firm", "PERSON", PI)} ${caseOf(FB, "sample-solo", "COMPANY", CB)}
    set session_replication_role = origin;`);
  const hrCase = "C-2026-00003";   // Hr's own case (the third case seeded above)
  // user-T (Case Manager) becomes Read only for this run: agent/portal:list only.
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'seed:cp92', end_reason = 'Sample: read only' where staff_id = (select id from platform_staff where actor_id = 'user-T') and ended_at is null;
    insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', (select id from platform_staff where actor_id = 'user-T'), 'READ_ONLY', 'seed:cp92')`);
  const extra = (on: boolean) => sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${FA}', '${CORPORATE_SEATS_EXTRA.key}', '${on}', 'seed:cp92')
    on conflict (firm_id, key) do update set value = excluded.value`);

  const db = new Db();
  const filesDir = mkdtempSync(join(tmpdir(), "cp92-files-")), files = new LocalFiles(filesDir);
  const mclock = new FakeClock(new Date());
  const messages = new Messages({ db: db as never, consent: new ConsentStore(auditEvent, mclock), files, jobs: fakeJobs(mclock), alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]), clock: mclock });
  const firmLocal = new LocalIdentity(SIGNING, () => clock.now()), clientLocal = new ClientLocalIdentity(SIGNING, () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: CLIENT_IDENTITY_PORT, useValue: clientLocal }, ClientIdentity, ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor },
    { provide: SYSTEM_IDENTITY_PORT, useFactory: systemIdentityPortFromConfig, inject: [PlatformClock] }, SystemIdentity, SystemStaffAccess, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
    { provide: MESSAGE_PORT, useValue: messages }, ...accessFeature.providers.filter((p) => p !== PlatformClock), ...seatsFeature.providers];
  @Module({ controllers: [PlatformIdentityController, PortalController, ...accessFeature.controllers, ...seatsFeature.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false }); apps.push(app);
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const staff = async (firmKey: string, actorId: string) => (await call(base, "POST", "/api/platform/session/local", { body: { firmKey, actorId, secondStep: true } })).body.token as string;
  const [tOwner, tOfficer, tReadOnly, tOther] = [await staff("sample-firm", "user-R"), await staff("sample-firm", "user-O"), await staff("sample-firm", "user-T"), await staff("sample-solo", "user-S")];
  const co = (t: string, company: string, path: string, body: unknown = {}) => call(base, "POST", `/api/platform/client-identity/companies/${company}/portal/${path}`, { token: t, body });
  const person = (t: string, p: string, verb: string, body: unknown = {}) => call(base, "POST", `/api/platform/clients/${p}/portal/${verb}`, { token: t, body });
  const clientSignIn = (email: string, firmKey = "sample-firm") => call(base, "POST", "/api/portal/session/local", { body: { firmKey, email } });
  const accountOf = (p: string) => sql(`select coalesce((select status::text from platform_client_account where person_id = '${p}'), 'NONE')`);
  const accountId = (p: string) => sql(`select id from platform_client_account where person_id = '${p}'`);
  const seatsOf = (company: string) => sql(`select coalesce(string_agg(kind::text || ':' || status::text, ',' order by created_at, id), '') from platform_client_seat where fo_company_id = '${company}'`);
  const outbox = (p: string) => sql(`select coalesce(string_agg(state::text || ' ' || class::text, ','), '') from msg_outbox where subject_id = '${p}'`);
  const mailTo = async (p: string) => {
    const id = sql(`select id from msg_outbox where subject_id = '${p}' order by created_at desc, id desc limit 1`);
    const f = id ? await files.get(FA, fileKeyOf(FA, id)) : null;
    return f ? JSON.parse(new TextDecoder().decode(f.bytes)) as { to: string; text: string } : null;
  };
  const tokenIn = (text: string) => /\/portal\/sample-firm\/activate\/([A-Za-z0-9_-]{43})/.exec(text)?.[1] ?? "";
  const linkCheck = (token: string) => call(base, "GET", `/api/portal/invitations/sample-firm/${token}`);
  const lines = (action: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and firm_id = '${FA}'`));
  const seatRule = async (p: string, company: string) => {
    try { return { ok: await withFirm(FA, () => seatAccess(db, FA, accountId(p), company)) }; }
    catch (e) { const r = (e as { getResponse?: () => { status: number; code?: string; detail?: string } }).getResponse?.(); return { status: r?.status, code: r?.code, detail: r?.detail }; }
  };

  ok("CP9-2 pass: the extra is a registered setting, off by default, changed only with the Owner's plan key", CORPORATE_SEATS_EXTRA.default === false && EXTRA_KEY === "agent/subscription:upgrade"
    && sql(`select string_agg(role::text, ',') from platform_role_permission where permission_key = '${EXTRA_KEY}'`) === "OWNER"
    && sql(`select change_permission from platform_setting_definition where key = '${CORPORATE_SEATS_EXTRA.key}'`) === EXTRA_KEY);
  ok("CP9-2 pass: the feature registers the seats controller and service", seatsFeature.controllers.includes(CompanySeatsController) && seatsFeature.providers.length === 1);

  // S1: the primary contact
  const roInvite = await co(tReadOnly, CO, "seats/primary");
  ok("CP9-2 S5 fail: a Read only staff member (no agent/portal:invite) inviting the primary contact → 403, nothing written", roInvite.status === 403 && accountOf(PP) === "NONE" && seatsOf(CO) === "", roInvite.body);
  const prim = await co(tOfficer, CO, "seats/primary");
  ok("CP9-2 S1 pass: a Case Officer invites the company's PRIMARY contact → the account PENDING_ACTIVATION, one PRIMARY seat ACTIVE, all the roster",
    prim.status === 200 && prim.body.sent === true && accountOf(PP) === "PENDING_ACTIVATION" && seatsOf(CO) === "PRIMARY:ACTIVE"
      && prim.body.seats.length === 1 && prim.body.seats[0].personId === PP && prim.body.seats[0].contactId === KP && prim.body.seats[0].scope === "ALL_ROSTER", prim.body);
  const mP = await mailTo(PP), tP = tokenIn(mP?.text ?? "");
  ok("CP9-2 S1 pass: the invitation went through MessagePort as TRANSACTIONAL to the contact, with a working activation link (PF-4pw's path)",
    /^(QUEUED|SENT) TRANSACTIONAL$/.test(outbox(PP)) && mP?.to === "primary.co@example.test" && (await linkCheck(tP)).status === 200, [outbox(PP), mP]);
  const twice = await co(tOwner, CO, "seats/primary");
  ok("CP9-2 S1 fail: inviting the primary contact again → 409, still one seat, one invitation", twice.status === 409 && seatsOf(CO) === "PRIMARY:ACTIVE" && sql(`select count(*) from platform_client_invitation where account_id = '${accountId(PP)}'`) === "1", twice.body);
  const noPrimary = await co(tOwner, NP, "seats/primary");
  ok("CP9-2 S1 fail: a company with a file and no PRIMARY contact → 409 \"Mark a primary contact … first\"", noPrimary.status === 409 && noPrimary.body.code === "NO_PRIMARY_CONTACT" && /primary contact/.test(noPrimary.body.detail ?? ""), noPrimary.body);
  const asPerson = await person(tOwner, PP, "invite");
  ok("CP9-2 S6 fail: the person route still invites principals only: the seat-only contact's own invite → 409 (PORTAL_STATE: already invited)", asPerson.status === 409, asPerson.body);
  const otherPerson = await person(tOwner, PO, "invite");
  ok("CP9-2 S6 fail: a contact who is no principal, invited on the person route → 409 NOT_PRINCIPAL (the company rule widens only the seat path)", otherPerson.status === 409 && otherPerson.body.code === "NOT_PRINCIPAL" && outbox(PO) === "", otherPerson.body);

  // S3: no LMIA file
  const noFile = await co(tOwner, NO, "seats/primary");
  ok("CP9-2 S3 fail: the primary contact of a company with no LMIA file → 422, nothing sent", noFile.status === 422 && noFile.body.code === "NO_LMIA_FILE" && accountOf(PN) === "NONE" && outbox(PN) === "", noFile.body);
  extra(true);
  const noFileAdd = await co(tOwner, NO, "seats", { contactId: KN });
  ok("CP9-2 S3 fail: an additional seat at a company with no LMIA file (extra on) → 422", noFileAdd.status === 422 && noFileAdd.body.code === "NO_LMIA_FILE", noFileAdd.body);
  extra(false);

  // S2: additional seats and the extra
  const off = await co(tOwner, CO, "seats", { contactId: KO });
  ok("CP9-2 S2 fail: an additional seat with the extra off → 403 naming the extra, nothing sent", off.status === 403 && off.body.code === "EXTRA_OFF" && off.body.extra === "portal.corporate_seats_extra"
    && /plan extra/.test(off.body.detail ?? "") && accountOf(PO) === "NONE" && outbox(PO) === "" && seatsOf(CO) === "PRIMARY:ACTIVE", off.body);
  extra(true);
  const on = await co(tOfficer, CO, "seats", { contactId: KO });
  ok("CP9-2 S2 pass: with the extra on → invited: the contact's account PENDING_ACTIVATION, an ADDITIONAL seat ACTIVE", on.status === 200 && on.body.sent === true && accountOf(PO) === "PENDING_ACTIVATION" && seatsOf(CO) === "PRIMARY:ACTIVE,ADDITIONAL:ACTIVE" && on.body.extraOn === true, on.body);
  const notContact = await co(tOwner, CO, "seats", { contactId: KN });
  ok("CP9-2 S2 fail: another company's contact as a seat here → 404", notContact.status === 404, notContact.body);
  const badBody = await co(tOwner, CO, "seats", { contactId: "x" }), extraField = await co(tOwner, CO, "seats", { contactId: KL, kind: "PRIMARY" });
  ok("CP9-2 S2 fail: a malformed contact id or an unknown field → 422", badBody.status === 422 && extraField.status === 422, [badBody.body, extraField.body]);
  // Hr is also an individual client: activate them as one (activation is PF-4pa's; the account made ACTIVE directly), then seat them.
  await person(tOwner, PH, "invite");
  sql(`update platform_client_account set status = 'ACTIVE' where person_id = '${PH}'`);
  const before = outbox(PH);
  const hr = await co(tOwner, CO, "seats", { contactId: KH });
  ok("CP9-2 S2 pass: a contact who already has portal access (an active individual client) is seated without a new email", hr.status === 200 && hr.body.sent === false && outbox(PH) === before && accountOf(PH) === "ACTIVE"
    && seatsOf(CO) === "PRIMARY:ACTIVE,ADDITIONAL:ACTIVE,ADDITIONAL:ACTIVE", hr.body);
  const late = await co(tOwner, CO, "seats", { contactId: KL }), tL = tokenIn((await mailTo(PL))?.text ?? "");
  ok("CP9-2 S2 pass: a fourth contact (never activates) is invited with a seat and a live link", late.body.sent === true && (await linkCheck(tL)).status === 200, late.body);
  const dup = await co(tOwner, CO, "seats", { contactId: KH });
  ok("CP9-2 S2 fail: seating a contact who already has a live seat here → 409 SEAT_EXISTS", dup.status === 409 && dup.body.code === "SEAT_EXISTS", dup.body);

  // The seat-only accounts activate and sign in; Hr signs in (dual).
  sql(`update platform_client_account set status = 'ACTIVE' where person_id in ('${PP}', '${PO}')`);
  const [sP, sO, sH] = [await clientSignIn("primary.co@example.test"), await clientSignIn("other.co@example.test"), await clientSignIn("hr.co@example.test")];
  const [tPp, tOo, tHh] = [String(sP.body.token), String(sO.body.token), String(sH.body.token)];
  ok("CP9-2 S4 pass: before the revoke each seated person reads the portal", [tPp, tOo, tHh].every((t) => t.length > 20) && (await call(base, "GET", "/api/portal/me", { token: tPp })).status === 200, [sP.body, sO.body, sH.body]);
  ok("CP9-2 S4 pass: the seat rule lets an ACTIVE seat read (CP9-3's reads)", (await seatRule(PP, CO)).ok?.status === "ACTIVE");

  // Seat suspend: a paused seat keeps its session; its reads answer 403 SEAT_SUSPENDED (BR-7).
  const otherSeat = on.body.seats.find((s) => s.personId === PO)!.seatId;
  const offSus = await co(tOfficer, CO, `seats/${otherSeat}/suspend`, { reason: "Left the hiring team" });
  ok("CP9-2 S5 fail: a Case Officer (no agent/portal:manage) pausing a seat → 403", offSus.status === 403, offSus.body);
  const noReason = await co(tOwner, CO, `seats/${otherSeat}/suspend`, {});
  ok("CP9-2 S4 fail: pausing a seat without a reason → 422", noReason.status === 422, noReason.body);
  const sus = await co(tOwner, CO, `seats/${otherSeat}/suspend`, { reason: "Left the hiring team" });
  const susRule = await seatRule(PO, CO);
  ok("CP9-2 S4 pass: a paused seat → SUSPENDED; its session is kept and the seat rule answers 403 SEAT_SUSPENDED",
    sus.status === 200 && sus.body.seats.find((s) => s.seatId === otherSeat)?.status === "SUSPENDED" && (await call(base, "GET", "/api/portal/me", { token: tOo })).status === 200
      && susRule.status === 403 && susRule.code === "SEAT_SUSPENDED" && /Sample Employer CO's files is paused/.test(susRule.detail ?? ""), [sus.body, susRule]);
  extra(false);
  const unsOff = await co(tOwner, CO, `seats/${otherSeat}/unsuspend`);
  ok("CP9-2 S2 fail: restoring a paused additional seat with the extra off → 403 EXTRA_OFF, still paused", unsOff.status === 403 && unsOff.body.code === "EXTRA_OFF" && (await seatRule(PO, CO)).code === "SEAT_SUSPENDED", unsOff.body);
  extra(true);
  const uns = await co(tOwner, CO, `seats/${otherSeat}/unsuspend`);
  ok("CP9-2 S4 pass: with the extra on, restoring it → ACTIVE", uns.status === 200 && (await seatRule(PO, CO)).ok?.status === "ACTIVE", uns.body);
  extra(false);

  // S5: another firm
  const crossCo = await co(tOther, CO, "seats/primary"), crossSeat = await co(tOther, CO, `seats/${otherSeat}/revoke`), crossRevoke = await co(tOther, CO, "revoke");
  const ghost = await co(tOther, randomUUID(), "revoke"), malformed = await co(tOther, "not-a-uuid", "revoke");
  ok("CP9-2 S5 fail: firm B's staff cannot seat, revoke a seat or revoke firm A's company: the same 404 as a random or malformed id",
    [crossCo, crossSeat, crossRevoke, ghost, malformed].every((r) => r.status === 404) && seatsOf(CO) === "PRIMARY:ACTIVE,ADDITIONAL:ACTIVE,ADDITIONAL:ACTIVE,ADDITIONAL:ACTIVE", [crossCo.text, crossSeat.text, malformed.text]);
  const wrongCompany = await co(tOwner, NP, `seats/${otherSeat}/revoke`);
  ok("CP9-2 S5 fail: a seat id under another company of the same firm → 404, the seat untouched", wrongCompany.status === 404 && (await seatRule(PO, CO)).ok?.status === "ACTIVE", wrongCompany.body);
  ok("CP9-2 S5 pass: firm B's staff seats its own company's primary contact", (await co(tOther, CB, "seats/primary")).body.seats?.[0]?.kind === "PRIMARY");

  // S4: revoke the company (AG-15-13, Q2)
  const offRevoke = await co(tOfficer, CO, "revoke");
  ok("CP9-2 S5 fail: a Case Officer revoking the company → 403, every seat still live", offRevoke.status === 403 && !seatsOf(CO).includes("REVOKED"), offRevoke.body);
  const rev = await co(tOwner, CO, "revoke", { reason: "Engagement ended" });
  ok("CP9-2 S4 pass: revoke the company → every seat REVOKED", rev.status === 200 && seatsOf(CO) === "PRIMARY:REVOKED,ADDITIONAL:REVOKED,ADDITIONAL:REVOKED,ADDITIONAL:REVOKED" && rev.body.seats.every((s) => s.status === "REVOKED"), rev.body);
  const [meP, meO, meH] = [await call(base, "GET", "/api/portal/me", { token: tPp }), await call(base, "GET", "/api/portal/me", { token: tOo }), await call(base, "GET", "/api/portal/me", { token: tHh })];
  ok("CP9-2 S4 pass: a seat-only person's live session is refused at once (401 SESSION_ENDED), both of them", meP.status === 401 && meP.body.code === "SESSION_ENDED" && meO.status === 401 && meO.body.code === "SESSION_ENDED", [meP.body, meO.body]);
  ok("CP9-2 S4 fail (Q2): a person who is also an individual client keeps their session and their own case", meH.status === 200
    && (await call(base, "GET", "/api/portal/cases", { token: tHh })).text.includes(hrCase) && accountOf(PH) === "ACTIVE", meH.body);
  const [rP, rH] = [await seatRule(PP, CO), await seatRule(PH, CO)];
  ok("CP9-2 S4 pass (BR-7): a revoked seat's read → 403 SEAT_REVOKED, for the seat-only and the dual person alike", rP.status === 403 && rP.code === "SEAT_REVOKED" && rH.status === 403 && rH.code === "SEAT_REVOKED"
    && rP.detail === "Your access to Sample Employer CO's files has ended.", [rP, rH]);
  ok("CP9-2 S4 pass: a seat-only contact who never activated: their live link no longer works", (await linkCheck(tL)).status === 404);
  ok("CP9-2 S4 pass: nothing is deleted: the four seats and their accounts stay (accounts keep their status)", sql(`select count(*) from platform_client_seat where fo_company_id = '${CO}'`) === "4" && accountOf(PP) === "ACTIVE");
  const again = await co(tOwner, CO, "revoke");
  ok("CP9-2 S4 pass: revoking a company with no live seat ends nothing more (0 seats)", again.status === 200 && Number(sql(`select detail->>'seats' from audit_event where action = 'platform.client.company_access_revoked' and firm_id = '${FA}' order by seq desc limit 1`)) === 0, again.body);
  const revSeatAgain = await co(tOwner, CO, `seats/${otherSeat}/revoke`);
  ok("CP9-2 S4 fail: a revoked seat stays revoked: revoking it again → 409", revSeatAgain.status === 409 && revSeatAgain.body.code === "SEAT_STATE", revSeatAgain.body);
  const reprimCo = await co(tOfficer, CO, "seats/primary");
  ok("CP9-2 S5 fail (fresh I1): after the company revoke a Case Officer (invite, no manage) cannot give the primary contact's seat back → 403 MISSING_PERMISSION, nothing seated",
    reprimCo.status === 403 && reprimCo.body.code === "MISSING_PERMISSION" && !seatsOf(CO).includes("ACTIVE"), reprimCo.body);
  const badSeat = await co(tOwner, CO, "seats/not-a-uuid/revoke", {});
  ok("CP9-2 S5 fail (fresh N1): a malformed seat id → 404 \"No such seat.\"", badSeat.status === 404 && badSeat.body.detail === "No such seat.", badSeat.body);
  const reprim = await co(tOwner, CO, "seats/primary");
  ok("CP9-2 S1 pass (BR-10, fresh I1): once no live PRIMARY seat is left, a manager (Owner) seats the primary contact again (a new seat; the account kept, no new email)", reprim.status === 200 && reprim.body.sent === false
    && seatsOf(CO).split(",").filter((x) => x === "PRIMARY:ACTIVE").length === 1 && (await seatRule(PP, CO)).ok?.status === "ACTIVE", reprim.body);

  // Review N2: revoking one seat: a seat-only person is signed out at once; a person who is also an individual client is not.
  const tPp2 = String((await clientSignIn("primary.co@example.test")).body.token);
  const primSeat = reprim.body.seats.find((s) => s.kind === "PRIMARY" && s.status === "ACTIVE")!.seatId;
  const revPrim = await co(tOwner, CO, `seats/${primSeat}/revoke`, { reason: "Changed role" });
  const meP2 = await call(base, "GET", "/api/portal/me", { token: tPp2 });
  ok("CP9-2 S4 pass (N2): revoking the seat-only primary contact's seat → REVOKED, their live session refused at once (401 SESSION_ENDED)", revPrim.status === 200
    && revPrim.body.seats.find((s) => s.seatId === primSeat)?.status === "REVOKED" && meP2.status === 401 && meP2.body.code === "SESSION_ENDED", [revPrim.body, meP2.body]);
  extra(true);
  const hr2 = await co(tOwner, CO, "seats", { contactId: KH }), hrSeat = hr2.body.seats.find((s) => s.personId === PH && s.status === "ACTIVE")?.seatId ?? "";
  const revHr = await co(tOwner, CO, `seats/${hrSeat}/revoke`);
  ok("CP9-2 S4 fail (N2, Q2): revoking the seat of a person who is also an individual client keeps their session and their own case", hr2.status === 200 && revHr.status === 200
    && (await call(base, "GET", "/api/portal/me", { token: tHh })).status === 200 && (await call(base, "GET", "/api/portal/cases", { token: tHh })).text.includes(hrCase) && (await seatRule(PH, CO)).code === "SEAT_REVOKED", [hr2.body, revHr.body]);

  // Review I2: re-seating a contact whose account staff revoked is PF-4pw's re-invite: agent/portal:manage, never invite alone.
  const revO = await person(tOwner, PO, "revoke", { reason: "Left the company" });
  const sentBefore = outbox(PO);
  const coReinvite = await co(tOfficer, CO, "seats", { contactId: KO });
  ok("CP9-2 S5 fail (I2): a Case Officer (invite, no manage) seating a contact whose account was revoked → 403, nothing sent, the account stays REVOKED",
    revO.body.status === "REVOKED" && coReinvite.status === 403 && coReinvite.body.code === "MISSING_PERMISSION" && outbox(PO) === sentBefore && accountOf(PO) === "REVOKED", coReinvite.body);
  const ownReinvite = await co(tOwner, CO, "seats", { contactId: KO });
  ok("CP9-2 S5 pass (I2): an Owner (manage) re-seats them: a fresh invitation, the account PENDING_ACTIVATION, a new ADDITIONAL seat",
    ownReinvite.status === 200 && ownReinvite.body.sent === true && accountOf(PO) === "PENDING_ACTIVATION" && ownReinvite.body.seats.filter((s) => s.personId === PO && s.status === "ACTIVE").length === 1, ownReinvite.body);
  // Break 4: revoking the person (PF-4pw's route) ends their company seats with the account; a later re-invite never revives them.
  const revO2 = await person(tOwner, PO, "revoke", { reason: "Left the company" });
  ok("CP9-2 S4 fail (break 4): revoking a person revokes their live seat too, the revoke line names it (the seat rule → 403 SEAT_REVOKED, no live seat left)",
    revO2.body.status === "REVOKED" && sql(`select detail->>'seatsEnded' from audit_event where action = 'platform.client.revoked' and detail->>'personId' = '${PO}' order by seq desc limit 1`) === "1" && sql(`select count(*) from platform_client_seat where account_id = '${accountId(PO)}' and status <> 'REVOKED'`) === "0" && (await seatRule(PO, CO)).code === "SEAT_REVOKED", revO2.body);

  // Break 6: the PRIMARY contact never takes an additional seat (it would block "Invite the primary contact", BR-10).
  const primAsAdd = await co(tOwner, CO, "seats", { contactId: KP });
  ok("CP9-2 S1 fail (break 6): the primary contact as an additional seat → 409 USE_PRIMARY, nothing seated", primAsAdd.status === 409 && primAsAdd.body.code === "USE_PRIMARY"
    && sql(`select count(*) from platform_client_seat where fo_company_id = '${CO}' and status <> 'REVOKED'`) === "0", primAsAdd.body);

  // Break 3: a seat-only contact invited and never active, whose link the company revoke voided, gets a fresh link when seated
  // again; the person route's Resend then works for them too (a live seat counts as a principal's case).
  const lateNoSeat = await person(tOwner, PL, "resend");
  ok("CP9-2 S6 fail (break 3): with no live seat and no case, the person route's Resend still refuses (409 NOT_PRINCIPAL)", lateNoSeat.status === 409 && lateNoSeat.body.code === "NOT_PRINCIPAL", lateNoSeat.body);
  const lateAgain = await co(tOwner, CO, "seats", { contactId: KL }), tL2 = tokenIn((await mailTo(PL))?.text ?? "");
  ok("CP9-2 S2 pass (break 3): re-seating an invited, never-active contact sends a fresh, working link", lateAgain.status === 200 && lateAgain.body.sent === true && !!tL2 && tL2 !== tL && (await linkCheck(tL2)).status === 200, lateAgain.body);
  const lateResend = await person(tOwner, PL, "resend"), tL3 = tokenIn((await mailTo(PL))?.text ?? "");
  ok("CP9-2 S6 pass (break 3): the person route's Resend works for a seated contact: a new link, the earlier one void", lateResend.status === 200 && lateResend.body.sent === true
    && (await linkCheck(tL3)).status === 200 && (await linkCheck(tL2)).status === 404, lateResend.body);

  // Break 8: a malformed id in the seat rule is the one 404, never a database error.
  const bad = await withFirm(FA, () => seatAccess(db, FA, accountId(PL), "nope")).then(() => 0, (e: { getResponse?: () => { status: number } }) => e.getResponse?.().status ?? 500);
  ok("CP9-2 S4 fail (break 8): the seat rule with a malformed company id → 404", bad === 404, bad);
  extra(false);

  // S6: an individual principal's invite still passes
  const ind = await person(tOwner, PI, "invite");
  ok("CP9-2 S6 pass: an individual principal's invite still passes on the person route (PENDING_ACTIVATION)", ind.status === 200 && ind.body.status === "PENDING_ACTIVATION" && accountOf(PI) === "PENDING_ACTIVATION", ind.body);

  // S5: audit
  ok("CP9-2 S5 pass: each action wrote one line: 8 seats granted (firm A: primary, other, hr, late, primary again, hr again, other again, late again), 1 paused, 1 restored, 2 seats revoked, 2 company revokes",
    lines("platform.client.seat_granted") === 8 && lines("platform.client.seat_revoked") === 2 && lines("platform.client.seat_suspended") === 1 && lines("platform.client.seat_unsuspended") === 1 && lines("platform.client.company_access_revoked") === 2,
    ["seat_granted", "seat_suspended", "seat_unsuspended", "company_access_revoked"].map((a) => lines(`platform.client.${a}`)));
  ok("CP9-2 S5 pass: the company revoke line names the seats ended and the accounts signed out (3 seat-only: primary, other, late; hr kept)",
    sql(`select (detail->>'seats') || ' ' || (detail->>'sessionsEnded') || ' ' || (detail->>'reason') from audit_event where action = 'platform.client.company_access_revoked' and firm_id = '${FA}' order by seq limit 1`) === "4 3 Engagement ended");
  ok("CP9-2 S5 fail: no seat or company line holds an email address", sql(`select count(*) from audit_event where entity in ('platform_client_seat', 'fo_company') and action like 'platform.client.%' and (detail::text ~ '@' or summary ~ '@')`) === "0");
  const callers = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? callers(join(dir, e.name)) : /\.ts$/.test(e.name) && /\binviteSeat\b/.test(readFileSync(join(dir, e.name), "utf8")) ? [join(dir, e.name).slice(STUDIO.length + 1)] : []);
  ok("CP9-2 S5 fail: nothing seats by itself: only the staff seat routes call the seat invitation", callers(join(STUDIO, "api", "src")).sort().join() === ["api/src/platform/client-identity/staff/company-seats.ts", "api/src/platform/client-identity/staff/service.ts"].join(), callers(join(STUDIO, "api", "src")));
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
