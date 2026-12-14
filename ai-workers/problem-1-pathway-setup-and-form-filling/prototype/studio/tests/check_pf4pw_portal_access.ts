// PF-4pw (R1.62 part 2; BACKLOG PF-4pw; AG-15-1, -2, -4, -6, -7, -8, -9, -28, -36, -49, -50, AG-18-43): the firm's staff manage a
// client's portal access, each rule with a pass and a fail. DW1 keys (invite, manage, list; 403 without). DW2 principal applicant only.
// DW3 invite through MessagePort as TRANSACTIONAL, in the client's language; the link works once the send is accepted. DW4 resend voids
// the first link. DW5 a suppressed address: "not sent: unsubscribed", nothing changes. DW6 suspend / unsuspend. DW7 revoke and re-invite.
// DW8 end all sessions. DW9 access state. DW10 another firm's client (404). DW11 nothing invites by itself (an imported client), a manual
// invite is the staff member's. DW12 one audit line per action, no email on any. DW13 a client token on front-office and system routes.
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app of PF-4's, PF-4p's and this feature's classes,
// with the real MessagePort (local channel, the real consent gate). US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4pw_portal_access.ts
import "reflect-metadata";
import { Controller, Get, Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4pw_scratch_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(DB, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

/** The answers' fields this test reads (all optional: a refusal has other fields). */
type Body = { status?: string; sent?: boolean; message?: string | null; code?: string; detail?: string; token?: string; lastSignInAt?: string | null; sessionMayBeOpen?: boolean;
  invitations: { state: string }[]; firm: { key: string }; [k: string]: unknown };
type Res = { status: number; body: Body; text: string };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body = { invitations: [], firm: { key: "" } } as unknown as Body; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body, text };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";   // PF-24w: required, no default
process.env.STUDIO_PUBLIC_URL = "http://portal.example.test";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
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
const feature = (await import("../api/src/features/platform-client-portal-access.ts")).default;
const { ClientPortalAccessController, PortalInvitationController } = await import("../api/src/platform/client-identity/staff/routes.ts");
const { INVITE_KEY, MANAGE_KEY, LIST_KEY } = await import("../api/src/platform/client-identity/staff/service.ts");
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

// Two probes on the other planes a client token must never pass (DW13; part 1's Nit carried here).
const { AnyStaff } = await import("../api/src/platform/identity/keys.ts");
const { AnySystemStaff } = await import("../api/src/platform/system-identity/keys.ts");
@Controller("api/front-office") class FrontOfficeProbe { @Get("pf4pw-probe") @AnyStaff("a front-office read") read() { return { ok: true }; } }
@Controller("api/system") class SystemProbe { @Get("pf4pw-probe") @AnySystemStaff("a system read") read() { return { ok: true }; } }

const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const SIGNING = "pf4pw-shared-local-secret-0123456789abcdef";
const apps: { close(): Promise<void> }[] = [];
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const W = randomUUID(), CMB = randomUUID();
  // Firm A: Client A (principal), Client F (French, principal), a family member (no case), Client U (unsubscribed), Client I
  // (imported by staff), Client N (no email); firm B: Client C.
  const [PA, PF, PM, PU, PI, PN, PC, PV, PX, PJ, PW, PE, PG] = Array.from({ length: 13 }, () => randomUUID());
  const people: [string, string, string, string | null, string | null][] = [[PA, FA, "A", "client.a@example.test", null], [PF, FA, "F", "client.f@example.test", "fr"],
    [PM, FA, "M", "family.m@example.test", null], [PU, FA, "U", "client.u@example.test", null], [PI, FA, "I", "client.i@example.test", null], [PN, FA, "N", null, null], [PC, FB, "C", "client.c@example.test", null],
    [PV, FA, "V", "client.v@example.test", null], [PX, FA, "X", "client.a@example.test", null],
    [PJ, FA, "J", "joe@example.test", null], [PW, FA, "W", "\uff4aoe@example.test.", null], [PE, FA, "E", "\u00e9lodie@example.test", null], [PG, FA, "G", "client.g@example.test", null]];
  const principals = [PA, PF, PU, PI, PN, PC, PV, PX, PJ, PW, PE, PG];
  sql(`set session_replication_role = replica;
    insert into fo_sales_setup (firm_id) values ('${FA}'), ('${FB}');
    insert into fo_person (id, firm_id, given_names, family_name, email, language, created_by, updated_at) values ${people.map(([id, f, n, e, l]) => `('${id}', '${f}', 'Client', '${n}', ${e ? `'${e}'` : "null"}, ${l ? `'${l}'` : "null"}, '${id === PI ? "staff:import-run" : "seed:pf4pw"}', now())`).join(", ")};
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'pf4pw', 'Sample work permit', '[]', 'seed:pf4pw');
    ${principals.map((p, n) => { const k = randomUUID(), f = p === PC ? FB : FA, key = p === PC ? "sample-solo" : "sample-firm";
      return `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${k}', '${W}', '${key}', '${f}', ${n + 1}, 'Client', 'PERSON', '${p}', 'seed:pf4pw');
        insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${randomUUID()}', '${W}', '${CMB}', 'user-P', 'seed:pf4pw', 'C-2026-${String(n + 1).padStart(5, "0")}', '${k}', '${key}', '${f}', now(), 'OPEN');`; }).join("\n")}
    insert into msg_firm (firm_id) values ('${FA}') on conflict do nothing;
    insert into msg_suppression (id, firm_id, channel, address, reason, created_by) values (gen_random_uuid(), '${FA}', 'EMAIL', 'client.u@example.test', 'UNSUBSCRIBE', 'seed:pf4pw');
    set session_replication_role = origin;`);
  // user-T (Case Manager) becomes Read only for this run: agent/portal:list only.
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'seed:pf4pw', end_reason = 'Sample: read only' where staff_id = (select id from platform_staff where actor_id = 'user-T') and ended_at is null;
    insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', (select id from platform_staff where actor_id = 'user-T'), 'READ_ONLY', 'seed:pf4pw')`);

  const db = new Db();
  const filesDir = mkdtempSync(join(tmpdir(), "pf4pw-files-")), files = new LocalFiles(filesDir);
  const mclock = new FakeClock(new Date());
  const messages = new Messages({ db: db as never, consent: new ConsentStore(auditEvent, mclock), files, jobs: fakeJobs(mclock), alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]), clock: mclock });
  const firmLocal = new LocalIdentity(SIGNING, () => clock.now()), clientLocal = new ClientLocalIdentity(SIGNING, () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: CLIENT_IDENTITY_PORT, useValue: clientLocal }, ClientIdentity, ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor },
    { provide: SYSTEM_IDENTITY_PORT, useFactory: systemIdentityPortFromConfig, inject: [PlatformClock] }, SystemIdentity, SystemStaffAccess, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
    { provide: MESSAGE_PORT, useValue: messages }, ...feature.providers.filter((p) => p !== PlatformClock)];
  @Module({ controllers: [PlatformIdentityController, PortalController, ...feature.controllers, FrontOfficeProbe, SystemProbe] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false }); apps.push(app);
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const staff = async (firmKey: string, actorId: string) => (await call(base, "POST", "/api/platform/session/local", { body: { firmKey, actorId, secondStep: true } })).body.token as string;
  const [tOwner, tOfficer, tReadOnly, tOther] = [await staff("sample-firm", "user-R"), await staff("sample-firm", "user-O"), await staff("sample-firm", "user-T"), await staff("sample-solo", "user-S")];
  const act = (t: string, p: string, verb: string, body: unknown = {}) => call(base, verb === "state" ? "GET" : "POST", `/api/platform/clients/${p}/portal${verb === "state" ? "" : `/${verb}`}`, { token: t, body: verb === "state" ? undefined : body });
  const clientSignIn = (email: string, firmKey = "sample-firm") => call(base, "POST", "/api/portal/session/local", { body: { firmKey, email } });
  const lines = (personId: string, action: string) => Number(sql(`select count(*) from audit_event where entity in ('platform_client_account', 'fo_person') and detail->>'personId' = '${personId}' and action = '${action}'`));
  const outbox = (personId: string) => sql(`select coalesce(string_agg(state::text || ' ' || class::text, ','), '') from msg_outbox where subject_id = '${personId}'`);
  /** The newest invitation email's words for a person (the rendered message MessagePort stored). */
  const mailOf = async (personId: string) => {
    const id = sql(`select id from msg_outbox where subject_id = '${personId}' order by created_at desc, id desc limit 1`);
    const f = await files.get(FA, fileKeyOf(FA, id));
    return f ? JSON.parse(new TextDecoder().decode(f.bytes)) as { subject: string; text: string; to: string; class: string } : null;
  };
  const tokenIn = (text: string) => /\/portal\/sample-firm\/activate\/([A-Za-z0-9_-]{43})/.exec(text)?.[1] ?? "";
  const linkCheck = (token: string, firmKey = "sample-firm") => call(base, "GET", `/api/portal/invitations/${firmKey}/${token}`);

  ok("PF-4pw pass: the feature registers both controllers, the service and its message port binding", feature.controllers.includes(ClientPortalAccessController) && feature.controllers.includes(PortalInvitationController) && feature.providers.length === 3);
  ok("PF-4pw pass: the keys are the requirement's (AG-15: invite, manage, list)", INVITE_KEY === "agent/portal:invite" && MANAGE_KEY === "agent/portal:manage" && LIST_KEY === "agent/portal:list");
  ok("PF-4pw pass: PF-3 seeds them as the requirement's roles (invite: Owner, Admin, Case Manager, Case Officer; manage: Owner, Admin, Case Manager)",
    sql(`select string_agg(role::text, ',' order by role) from platform_role_permission where permission_key = 'agent/portal:invite'`) === "OWNER,ADMIN,CASE_MANAGER,CASE_OFFICER".split(",").sort((a, b) => ["OWNER", "ADMIN", "CASE_MANAGER", "CASE_OFFICER"].indexOf(a) - ["OWNER", "ADMIN", "CASE_MANAGER", "CASE_OFFICER"].indexOf(b)).join(",")
      && sql(`select string_agg(role::text, ',' order by role) from platform_role_permission where permission_key = 'agent/portal:manage'`) === "OWNER,ADMIN,CASE_MANAGER");

  // DW1: keys
  const roInvite = await act(tReadOnly, PA, "invite");
  ok("PF-4pw DW1 fail: a Read only staff member (no agent/portal:invite) inviting → 403, nothing written", roInvite.status === 403 && outbox(PA) === "" && sql(`select count(*) from platform_client_account where person_id = '${PA}'`) === "0", roInvite.body);
  ok("PF-4pw DW1 pass: Read only reads the access state (agent/portal:list)", (await act(tReadOnly, PA, "state")).status === 200);
  const noToken = await call(base, "GET", `/api/platform/clients/${PA}/portal`);
  ok("PF-4pw DW1 fail: no staff token → 401", noToken.status === 401, noToken.body);

  // DW2: principal applicant only
  const family = await act(tOwner, PM, "invite");
  ok("PF-4pw DW2 fail: inviting a family member who is not the principal → 409 with the reason, nothing sent", family.status === 409 && family.body.code === "NOT_PRINCIPAL" && /principal applicant/.test(family.body.detail ?? "") && outbox(PM) === "", family.body);
  const noEmail = await act(tOwner, PN, "invite");
  ok("PF-4pw DW2 fail: a principal with no email → 409 \"Add this client's email address first\"", noEmail.status === 409 && noEmail.body.code === "NO_EMAIL", noEmail.body);

  // DW3: invite
  const inv = await act(tOfficer, PA, "invite");
  ok("PF-4pw DW3 pass: a Case Officer (agent/portal:invite) invites the principal: sent, PENDING_ACTIVATION, one live invitation", inv.status === 200 && inv.body.sent === true && inv.body.status === "PENDING_ACTIVATION" && inv.body.invitations.length === 1 && inv.body.invitations[0].state === "LIVE", inv.body);
  ok("PF-4pw DW3 pass: the email went through MessagePort as TRANSACTIONAL, To the client only", outbox(PA) === "QUEUED TRANSACTIONAL" || outbox(PA) === "SENT TRANSACTIONAL", outbox(PA));
  const m1 = await mailOf(PA), t1 = tokenIn(m1?.text ?? "");
  ok("PF-4pw DW3 pass: the email (English by default) carries the firm's name and a /portal/<firm key>/activate/<token> link, valid 7 days", !!t1 && m1!.to === "client.a@example.test" && /Your client portal at /.test(m1!.subject) && /7 days/.test(m1!.text) && !/\?/.test(m1!.text.split("\n").find((l) => l.includes("/activate/")) ?? "?"), m1);
  ok("PF-4pw DW3 pass: only the link's SHA-256 is stored, never the token", sql(`select count(*) from platform_client_invitation where token_hash = encode(sha256(convert_to('${t1}', 'UTF8')), 'hex')`) === "1" && sql(`select count(*) from platform_client_invitation where token_hash = '${t1}'`) === "0");
  const l1 = await linkCheck(t1);
  ok("PF-4pw DW3 pass: the client's link works (its firm and expiry, nothing else)", l1.status === 200 && l1.body.firm.key === "sample-firm" && Object.keys(l1.body).sort().join() === "expiresAt,firm", l1.body);
  const wrongFirm = await linkCheck(t1, "sample-solo"), garbage = await linkCheck("x".repeat(43)), malformed = await linkCheck("short");
  ok("PF-4pw DW3 fail: the link under another firm's key, an unknown token and a malformed one are the same 404", [wrongFirm, garbage, malformed].every((r) => r.status === 404 && r.text === wrongFirm.text), [wrongFirm.text, garbage.text, malformed.text]);
  const again = await act(tOwner, PA, "invite");
  ok("PF-4pw DW3 fail: inviting an invited client again → 409 naming Resend; still one invitation", again.status === 409 && /Resend/.test(again.body.detail ?? "") && sql(`select count(*) from platform_client_invitation where account_id = (select id from platform_client_account where person_id = '${PA}')`) === "1", again.body);
  // QA-904 (RFC 9457 §3.1.4): the Problem Details "status" is the HTTP status as a number; the client's access state has its own member.
  // Body types `status` as the access state (a string, on the success answers); on this refusal it must be the number 409.
  ok("QA-904 fail: the refused Invite's Problem Details carry \"status\": 409 and the state in \"accessState\" (PENDING_ACTIVATION), code PORTAL_STATE", (again.body.status as unknown) === 409 && again.body.accessState === "PENDING_ACTIVATION" && again.body.code === "PORTAL_STATE", again.body);
  const fr = await act(tOwner, PF, "invite"), mf = await mailOf(PF);
  ok("PF-4pw DW3 pass: a client whose language is French gets the French invitation (AG-15-36)", fr.body.sent === true && /^Votre portail client chez /.test(mf?.subject ?? "") && /valable 7 jours/.test(mf?.text ?? ""), mf);
  ok("PF-4pw DW3 fail: an invited client who has not activated cannot sign in (not active yet)", (await clientSignIn("client.a@example.test")).body.code === "CLIENT_NOT_ACTIVE");
  // Day 8: the link's 7 days are over (its dates moved back a week and a second; staff sessions keep the real clock).
  sql(`update platform_client_invitation set created_at = created_at - interval '7 days 1 second', expires_at = expires_at - interval '7 days 1 second' where token_hash = encode(sha256(convert_to('${t1}', 'UTF8')), 'hex')`);
  ok("PF-4pw DW3 fail: after 7 days the link answers 404", (await linkCheck(t1)).status === 404);
  const later = await act(tOwner, PA, "state");
  ok("PF-4pw DW9 pass: the access state shows the invitation EXPIRED", later.body.invitations?.[0]?.state === "EXPIRED", later.body);

  // DW4: resend
  const re = await act(tOwner, PA, "resend"), t2 = tokenIn((await mailOf(PA))?.text ?? "");
  ok("PF-4pw DW4 pass: resend sends a fresh link; no new account", re.status === 200 && re.body.sent === true && !!t2 && t2 !== t1 && sql(`select count(*) from platform_client_account where person_id = '${PA}'`) === "1", re.body);
  ok("PF-4pw DW4 fail: resend makes the first link 404", (await linkCheck(t1)).status === 404);
  ok("PF-4pw DW4 pass: and the second link works", (await linkCheck(t2)).status === 200);
  const re2 = await act(tOwner, PA, "resend"), t2b = tokenIn((await mailOf(PA))?.text ?? "");
  ok("PF-4pw DW4 fail: a second resend makes the still-live second link 404 at once", re2.body.sent === true && !!t2b && (await linkCheck(t2)).status === 404, re2.body);
  ok("PF-4pw DW4 pass: and the third link works", (await linkCheck(t2b)).status === 200);
  ok("PF-4pw DW4 pass: the history shows one LIVE link, the earlier two VOIDED", (await act(tOwner, PA, "state")).body.invitations.map((i) => i.state).sort().join() === "LIVE,VOIDED,VOIDED");
  const reNone = await act(tOwner, PM, "resend");
  ok("PF-4pw DW4 fail: resend for someone never invited → 409 (the family member is also not a principal, but nothing is invited)", reNone.status === 409 && outbox(PM) === "", reNone.body);

  // DW5: the consent gate
  const unsub = await act(tOwner, PU, "invite");
  ok("PF-4pw DW5 fail: an unsubscribed address is not sent: \"Invitation not sent: unsubscribed\"; the client stays not invited, no link kept",
    unsub.status === 200 && unsub.body.sent === false && unsub.body.message === "Invitation not sent: unsubscribed" && unsub.body.status === "NOT_INVITED" && unsub.body.invitations.length === 0 && outbox(PU) === "SUPPRESSED TRANSACTIONAL", unsub.body);
  ok("PF-4pw DW5 pass: the refused send is one audit line \"not sent\" with its reason", lines(PU, "platform.client.invitation_not_sent") === 1 && lines(PU, "platform.client.invited") === 0);
  ok("PF-4pw DW5 fail (review I1): a refused first invite makes no account (nothing holds the address)", sql(`select count(*) from platform_client_account where person_id = '${PU}'`) === "0");
  sql(`alter table msg_suppression disable trigger user; delete from msg_suppression where address = 'client.u@example.test'; alter table msg_suppression enable trigger user`);
  ok("PF-4pw DW5 pass: once the address may receive it, the invitation goes (the gate passes TRANSACTIONAL)", (await act(tOwner, PU, "invite")).body.status === "PENDING_ACTIVATION");
  sql(`insert into msg_suppression (id, firm_id, channel, address, reason, created_by) values (gen_random_uuid(), '${FA}', 'EMAIL', 'client.u@example.test', 'UNSUBSCRIBE', 'seed:pf4pw')`);
  const tu = tokenIn((await mailOf(PU))?.text ?? ""), reU = await act(tOwner, PU, "resend");
  ok("PF-4pw DW5 fail: a resend the gate refuses changes nothing: \"Invitation not re-sent: unsubscribed\", the earlier link still works (AG-15-2)", reU.body.message === "Invitation not re-sent: unsubscribed" && reU.body.status === "PENDING_ACTIVATION" && (await linkCheck(tu)).status === 200, reU.body);

  // Review I1: the person's address changes to a suppressed one, then a resend the gate refuses: the account keeps its address
  // and the earlier link still works.
  await act(tOwner, PV, "invite");
  const tv = tokenIn((await mailOf(PV))?.text ?? "");
  sql(`set session_replication_role = replica; update fo_person set email = 'client.v.new@example.test' where id = '${PV}'; set session_replication_role = origin;
    insert into msg_suppression (id, firm_id, channel, address, reason, created_by) values (gen_random_uuid(), '${FA}', 'EMAIL', 'client.v.new@example.test', 'UNSUBSCRIBE', 'seed:pf4pw')`);
  const reV = await act(tOwner, PV, "resend");
  ok("PF-4pw DW5 fail (review I1): a refused resend to a changed, suppressed address changes nothing: the account's address, its status and the earlier link",
    reV.body.sent === false && sql(`select email || ' ' || status from platform_client_account where person_id = '${PV}'`) === "client.v@example.test PENDING_ACTIVATION" && (await linkCheck(tv)).status === 200, reV.body);
  sql(`set session_replication_role = replica; update fo_person set email = 'client.v2@example.test' where id = '${PV}'; set session_replication_role = origin`);
  const reV2 = await act(tOwner, PV, "resend");
  ok("PF-4pw DW4 pass: an accepted resend after a corrected address goes to the new address, which the account now holds; the old link is void",
    reV2.body.sent === true && (await mailOf(PV))?.to === "client.v2@example.test" && sql(`select email from platform_client_account where person_id = '${PV}'`) === "client.v2@example.test" && (await linkCheck(tv)).status === 404, reV2.body);
  const taken = await act(tOwner, PX, "invite");
  ok("PF-4pw DW2 fail: a second principal with an address another client's account holds → 409 EMAIL_TAKEN, nothing sent", taken.status === 409 && taken.body.code === "EMAIL_TAKEN" && outbox(PX) === "", taken.body);

  // Break M1: one inbox, however the address is spelt (MessagePort's normaliseAddress is the one form).
  ok("PF-4pw DW3 pass: Joe is invited", (await act(tOwner, PJ, "invite")).body.status === "PENDING_ACTIVATION");
  const look = await act(tOwner, PW, "invite");
  ok("PF-4pw DW2 fail (break M1): a lookalike of Joe's address (a fullwidth letter and a trailing dot) → 409 EMAIL_TAKEN, never a second link to the same inbox", look.status === 409 && look.body.code === "EMAIL_TAKEN" && outbox(PW) === "", look.body);
  // Break M3: ordinary input never answers 500.
  const accent = await act(tOwner, PE, "invite");
  ok("PF-4pw DW2 fail (break M3): an address that cannot receive email (an accented local part) → 409 NO_EMAIL, nothing sent", accent.status === 409 && accent.body.code === "NO_EMAIL" && outbox(PE) === "", accent.body);
  // Break M2: a record merged into another: its link and its account no longer open.
  const merge = (on: boolean) => sql(`set session_replication_role = replica; update fo_person set merged_into_id = ${on ? `'${PA}'` : "null"}, merged_at = ${on ? "now()" : "null"} where id = '${PG}'; set session_replication_role = origin`);
  await act(tOwner, PG, "invite");
  const tg = tokenIn((await mailOf(PG))?.text ?? "");
  ok("PF-4pw DW3 pass: G's link works before the merge", (await linkCheck(tg)).status === 200);
  merge(true);
  ok("PF-4pw DW10 fail (break M2): once G's record is merged into another, G's link → 404", (await linkCheck(tg)).status === 404);
  merge(false);
  sql(`update platform_client_account set status = 'ACTIVE' where person_id = '${PG}'`);
  const tG = String((await clientSignIn("client.g@example.test")).body.token);
  merge(true);
  const gMe = await call(base, "GET", "/api/portal/me", { token: tG }), gIn = await clientSignIn("client.g@example.test");
  ok("PF-4pw DW10 fail (break M2): a merged-away record's live session → 401 and its sign-in is refused (CLIENT_MERGED)", gMe.status === 401 && gMe.body.code === "CLIENT_MERGED" && gIn.status === 401 && gIn.body.code === "CLIENT_MERGED", [gMe.body, gIn.body]);

  // DW6: suspend / unsuspend (Client A activated: activation is the next part, so the account is made ACTIVE directly)
  sql(`update platform_client_invitation set used_at = now() where token_hash = encode(sha256(convert_to('${t2b}', 'UTF8')), 'hex'); update platform_client_account set status = 'ACTIVE' where person_id = '${PA}'`);
  const sA = await clientSignIn("client.a@example.test"), tA = String(sA.body.token);
  ok("PF-4pw DW6 pass: the active client signs in and reads their account", sA.status === 200 && (await call(base, "GET", "/api/portal/me", { token: tA })).status === 200, sA.body);
  ok("PF-4pw DW9 pass: the access state shows ACTIVE, the last sign-in and a session that may be open", await act(tReadOnly, PA, "state").then((r) => r.body.status === "ACTIVE" && !!r.body.lastSignInAt && r.body.sessionMayBeOpen === true));
  const offSuspend = await act(tOfficer, PA, "suspend", { reason: "Unpaid invoice" });
  ok("PF-4pw DW1 fail: a Case Officer (no agent/portal:manage) suspending → 403, the client still reads", offSuspend.status === 403 && (await call(base, "GET", "/api/portal/me", { token: tA })).status === 200, offSuspend.body);
  const noReason = await act(tOwner, PA, "suspend", {}), blank = await act(tOwner, PA, "suspend", { reason: " \u200b " }), withEmail = await act(tOwner, PA, "suspend", { reason: "ask boss@firm.test" });
  ok("PF-4pw DW6 fail (break M3): a reason holding an email address → 422 (it would go on the audit trail), never a 500", withEmail.status === 422, withEmail.body);
  ok("PF-4pw DW6 fail: suspend without a reason, or with only spaces and an invisible character → 422 naming the field", noReason.status === 422 && blank.status === 422 && /reason/.test(noReason.text), [noReason.body, blank.body]);
  const sus = await act(tOwner, PA, "suspend", { reason: "Unpaid invoice" });
  const nextReq = await call(base, "GET", "/api/portal/me", { token: tA }), signInSus = await clientSignIn("client.a@example.test");
  ok("PF-4pw DW6 pass: suspend → SUSPENDED", sus.status === 200 && sus.body.status === "SUSPENDED", sus.body);
  ok("PF-4pw DW6 fail: the client's next request → 401 and sign-in is refused (paused)", nextReq.status === 401 && signInSus.status === 401 && signInSus.body.code === "CLIENT_PAUSED", [nextReq.body, signInSus.body]);
  ok("PF-4pw DW6 pass: data kept: the account, its invitations and the case are all still there", sql(`select (select count(*) from platform_client_account where person_id = '${PA}') + (select count(*) from platform_client_invitation where account_id = (select id from platform_client_account where person_id = '${PA}'))`) === "4");
  ok("PF-4pw DW6 fail: suspending a suspended client → 409", (await act(tOwner, PA, "suspend", { reason: "Again" })).status === 409);
  const uns = await act(tOwner, PA, "unsuspend"), sAgain = await clientSignIn("client.a@example.test");
  ok("PF-4pw DW6 pass: unsuspend restores: ACTIVE and the client signs in again", uns.body.status === "ACTIVE" && sAgain.status === 200, [uns.body, sAgain.body]);
  ok("PF-4pw DW6 fail: the session from before the suspension stays ended", (await call(base, "GET", "/api/portal/me", { token: tA })).status === 401);

  // DW8: end all sessions
  const tA2 = String(sAgain.body.token), tA3 = String((await clientSignIn("client.a@example.test")).body.token);
  const ended = await act(tOwner, PA, "sessions/end");
  ok("PF-4pw DW8 pass: the firm ends all sessions: both live sessions → 401, the account stays ACTIVE", ended.body.status === "ACTIVE" && (await call(base, "GET", "/api/portal/me", { token: tA2 })).status === 401 && (await call(base, "GET", "/api/portal/me", { token: tA3 })).status === 401, ended.body);
  ok("PF-4pw DW8 pass: the client can sign in again afterwards", (await clientSignIn("client.a@example.test")).status === 200);
  ok("PF-4pw DW8 fail: ending sessions of a client never activated → 409", (await act(tOwner, PF, "sessions/end")).status === 409);

  // DW7: revoke and re-invite
  const tA4 = String((await clientSignIn("client.a@example.test")).body.token);
  const offRevoke = await act(tOfficer, PA, "revoke", {});
  ok("PF-4pw DW1 fail: a Case Officer revoking → 403", offRevoke.status === 403);
  const rev = await act(tOwner, PA, "revoke", { reason: "Engagement ended" });
  ok("PF-4pw DW7 pass: revoke → REVOKED; the record stays", rev.body.status === "REVOKED" && sql(`select count(*) from platform_client_account where person_id = '${PA}'`) === "1", rev.body);
  const revReq = await call(base, "GET", "/api/portal/me", { token: tA4 }), revIn = await clientSignIn("client.a@example.test");
  ok("PF-4pw DW7 pass: revoke records the end of every session (so a later activation never revives one)", sql(`select sessions_ended_at >= last_sign_in_at from platform_client_account where person_id = '${PA}'`) === "t");
  ok("PF-4pw DW7 fail: revoke ends every session at once (the live token → 401) and a revoked client can no longer sign in", revReq.status === 401 && revIn.status === 401 && revIn.body.code === "CLIENT_REVOKED", [revReq.body, revIn.body]);
  const revF = await act(tOwner, PF, "revoke", {}), tf = tokenIn(mf?.text ?? "");
  ok("PF-4pw DW7 pass: revoking an invited client voids the live link", revF.body.status === "REVOKED" && (await linkCheck(tf)).status === 404, revF.body);
  ok("PF-4pw DW7 fail: Resend on a revoked client → 409 naming Re-invite", await act(tOwner, PA, "resend").then((r) => r.status === 409 && /Re-invite/.test(r.body.detail ?? "")));
  ok("PF-4pw DW1 fail: a Case Officer re-inviting a revoked client → 403 (agent/portal:manage)", (await act(tOfficer, PA, "reinvite")).status === 403);
  const rin = await act(tOwner, PA, "reinvite"), t3 = tokenIn((await mailOf(PA))?.text ?? "");
  ok("PF-4pw DW7 pass: re-invite a revoked client → a fresh link, PENDING_ACTIVATION (AG-15-8)", rin.body.status === "PENDING_ACTIVATION" && !!t3 && (await linkCheck(t3)).status === 200, rin.body);
  ok("PF-4pw DW7 fail: re-inviting a client who is not revoked → 409", (await act(tOwner, PI, "reinvite")).status === 409);

  // DW10: another firm
  const crossInvite = await act(tOther, PA, "invite"), crossState = await act(tOther, PA, "state"), crossSuspend = await act(tOther, PA, "suspend", { reason: "x1" });
  const badId = await act(tOther, "not-a-uuid", "state"), ghost = await act(tOther, randomUUID(), "state");
  ok("PF-4pw DW10 fail: firm B's staff cannot invite, read or suspend firm A's client: the same 404 as a random or malformed id",
    [crossInvite, crossState, crossSuspend, badId, ghost].every((r) => r.status === 404 && r.text === crossState.text), [crossInvite.text, crossState.text, badId.text]);
  ok("PF-4pw DW10 pass: firm B's staff invites its own client", (await act(tOther, PC, "invite")).body.status === "PENDING_ACTIVATION");

  // DW11: nothing invites by itself
  ok("PF-4pw DW11 fail: an imported client is not invited automatically: no account, no message, until a staff member asks", sql(`select count(*) from platform_client_account where person_id = '${PI}'`) === "0" && outbox(PI) === "");
  const callers = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? callers(join(dir, e.name)) : /\.ts$/.test(e.name) && /\bClientPortalAccess\b/.test(readFileSync(join(dir, e.name), "utf8")) ? [join(dir, e.name).slice(STUDIO.length + 1)] : []);
  ok("PF-4pw DW11 fail: no job, import, automation or event handler calls the invite service (only the staff routes, CP9-2's company seat routes, and its feature)", callers(join(STUDIO, "api", "src")).sort().join() === ["api/src/features/platform-client-portal-access.ts", "api/src/platform/client-identity/staff/company-seats.ts", "api/src/platform/client-identity/staff/routes.ts", "api/src/platform/client-identity/staff/service.ts"].join(), callers(join(STUDIO, "api", "src")));
  const manual = await act(tOwner, PI, "invite");
  ok("PF-4pw DW11 pass: a manual invite of the imported client goes, recorded as the staff member's deliberate action (AG-15-49)", manual.body.status === "PENDING_ACTIVATION"
    && sql(`select actor || ' ' || (detail->>'manual') from audit_event where action = 'platform.client.invited' and detail->>'personId' = '${PI}'`) === `staff:${sql(`select id from platform_staff where actor_id = 'user-R'`)} true`);

  // DW12: audit
  const want: [string, number][] = [["invited", 1], ["invitation_resent", 2], ["suspended", 1], ["unsuspended", 1], ["sessions_ended", 1], ["revoked", 1], ["reinvited", 1]];
  ok("PF-4pw DW12 pass: each action wrote one line (Client A: invite, two resends, suspend, unsuspend, end sessions, revoke, re-invite)",
    want.every(([a, n]) => lines(PA, `platform.client.${a}`) === n), want.map(([a]) => lines(PA, `platform.client.${a}`)));
  ok("PF-4pw DW12 pass: the suspend line keeps its reason and the before and after state", sql(`select (detail->>'reason') || ' ' || (detail->>'status_before') || ' ' || (detail->>'status_after') from audit_event where action = 'platform.client.suspended'`) === "Unpaid invoice ACTIVE SUSPENDED");
  ok("PF-4pw DW12 fail: refused actions (403, 409) wrote no line, and no line holds an email address", lines(PA, "platform.client.invitation_not_sent") === 0
    && sql(`select count(*) from audit_event where entity = 'platform_client_account' and (detail::text ~ '@' or summary ~ '@')`) === "0");

  // DW13 (part 1's Nit on 958d7931): a client token on a front-office and a system route
  sql(`update platform_client_account set status = 'ACTIVE' where person_id = '${PC}'`);
  const tClient = String((await clientSignIn("client.c@example.test", "sample-solo")).body.token);
  const onFo = await call(base, "GET", "/api/front-office/pf4pw-probe", { token: tClient }), onStaffPortal = await call(base, "GET", `/api/platform/clients/${PC}/portal`, { token: tClient });
  ok("PF-4pw DW13 fail: a client token on a front-office route and on the staff portal routes → 401", onFo.status === 401 && onStaffPortal.status === 401, [onFo.body, onStaffPortal.body]);
  const onSystem = await call(base, "GET", "/api/system/pf4pw-probe", { token: tClient });
  ok("PF-4pw DW13 fail: a client token on a system route → 401", onSystem.status === 401, onSystem.body);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
