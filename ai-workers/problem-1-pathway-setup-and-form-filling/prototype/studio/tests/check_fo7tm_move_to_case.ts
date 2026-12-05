// FO-7tm (R1.58 W3; BACKLOG FO-7tm; FO-7t's sources AG-6-59..62, -69; P-607, P-694; legal reading Unconfirmed: no
// counsel): move a client's money held before a case to one of that client's cases, through
// POST /api/front-office/money/trust/moves-to-case { personId, caseId, currency, amountMinor, reason, idempotencyKey }
// (agent/payment:record) → 201 { fromEntryId, toEntryId, personId, caseId, amountMinor, currency, beforeCaseMinor, onCaseMinor }
// (200 for the same key again), and GET …/moves-to-case/cases?personId= (the picker). Every line of the row's Done when,
// each a pass and a fail: MV1 more than held, MV2 another person's case, MV3 firm B's person, MV4 two moves at once,
// MV5 the idempotency key, MV6 trust off; MV7 the audit line and C5.
// A scratch database (every migration), a Nest app of PF-4's guard, PF-12's walls, FO-7b's invoices and FO-7t's trust,
// with the local sign-in stand-in; the mail is the fake. No network, no model call (US$0). Amounts are Sample. Dropped at
// the end, also when the feature is missing.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo7tm_move_to_case.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo7tm_scratch_${process.pid}`, urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
let app: { close(): Promise<void> } | null = null;
const mail = fakeMail();
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  process.env.DATABASE_URL = urlOf(DB);
  for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "APP_DATABASE_URL"]) delete process.env[k];
  const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
  const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
  const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
  const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
  const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
  const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
  const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
  const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
  const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
  const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
  const trust = (await import("../api/src/features/client-money-trust.ts")).default;
  const invoices = (await import("../api/src/features/client-money-invoices.ts")).default;
  const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  const local = new LocalIdentity("fo7tm-check-signing-key-0123456789abcdef", () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MAIL_PORT, useValue: mail }, ...trust.providers, ...invoices.providers];
  @Module({ controllers: [PlatformIdentityController, ...trust.controllers, ...invoices.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}/api/front-office/money`;
  const raw = async (token: string, method: string, path: string, body?: unknown): Promise<Res> => {
    const r = await fetch(`${base}${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
  };
  const call = (token: string, method: string, path: string, body?: unknown) => raw(token, method, `/trust${path}`, body);
  const signIn = async (actorId: string, firmKey: string) => {
    const r = await fetch(`${base.replace("/front-office/money", "")}/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
    const b = await r.json() as { token?: string }; if (!b.token) throw new Error(JSON.stringify(b)); return b.token;
  };

  await seedSampleFirms(owner); await seedSampleFirmsFrontOffice(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const person = (firm: string, n: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Client ${n}', 'Sample', 'fo7tm.${n}@example.org', 'seed:FO-7tm', now()) returning id`);
  const PA = person(A, "a"), PC = person(A, "c"), PD = person(A, "d"), PB = person(B, "b");
  // user-R: sample-firm's Owner (every money key); user-T: a Case Manager, given agent/payment:record here but holding
  // neither agent/refund:create nor agent/invoice:issue (BR-11: a clerk takes money but does not return it); user-O: a
  // Case Officer given agent/invoice:issue and agent/refund:create here but seeing no case and no client (C5's fail
  // closed); user-S: sample-solo's Owner.
  const tR = await signIn("user-R", "sample-firm"), tO = await signIn("user-O", "sample-firm"), tS = await signIn("user-S", "sample-solo");
  const staffR = sql(`select id from platform_staff where actor_id = 'user-R' and firm_id = '${A}'`);
  const W = "00000000-0000-4000-8000-0000000f27a0", CLIENT_A = "00000000-0000-4000-8000-0000000f27a1", CLIENT_C = "00000000-0000-4000-8000-0000000f27a2", CLIENT_B = "00000000-0000-4000-8000-0000000f27a3";
  const CASE = "00000000-0000-4000-8000-0000000f27b1", CASE2 = "00000000-0000-4000-8000-0000000f27b2", CASE_C = "00000000-0000-4000-8000-0000000f27b3", CASE_B = "00000000-0000-4000-8000-0000000f27b4";
  sql(`set session_replication_role = replica;
    insert into workspace (id, key, label) values ('${W}', 'fo7tm-check', 'FO-7tm (Sample)');
    insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values
      ('${CLIENT_A}', '${W}', 'sample-firm', '${A}', 1, 'Client a (Sample)', 'PERSON', '${PA}', 'seed:FO-7tm'),
      ('${CLIENT_C}', '${W}', 'sample-firm', '${A}', 2, 'Client c (Sample)', 'PERSON', '${PC}', 'seed:FO-7tm'),
      ('${CLIENT_B}', '${W}', 'sample-solo', '${B}', 1, 'Client b (Sample)', 'PERSON', '${PB}', 'seed:FO-7tm');
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status) values
      ('${CASE}', '${W}', gen_random_uuid(), 'user-P', 'user-R', 'C-2026-07201', 'sample-firm', '${A}', '${CLIENT_A}', 'OPEN'),
      ('${CASE2}', '${W}', gen_random_uuid(), 'user-P', 'user-R', 'C-2026-07202', 'sample-firm', '${A}', '${CLIENT_A}', 'OPEN'),
      ('${CASE_C}', '${W}', gen_random_uuid(), 'user-P', 'user-R', 'C-2026-07203', 'sample-firm', '${A}', '${CLIENT_C}', 'OPEN'),
      ('${CASE_B}', '${W}', gen_random_uuid(), 'user-P', 'user-S', 'C-2026-07201', 'sample-solo', '${B}', '${CLIENT_B}', 'OPEN');
    insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values
      (gen_random_uuid(), '${A}', 'P-07201', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${PA}', '${PA}', '${staffR}', 'seed:FO-7tm', now()),
      (gen_random_uuid(), '${A}', 'P-07202', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${PC}', '${PC}', '${staffR}', 'seed:FO-7tm', now()),
      (gen_random_uuid(), '${A}', 'P-07203', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${PD}', '${PD}', '${staffR}', 'seed:FO-7tm', now());
    delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key in ('agent/case:view.all', 'agent/prospect:view.all');
    insert into platform_role_permission (role, permission_key) values ('CASE_OFFICER', 'agent/invoice:issue'), ('CASE_OFFICER', 'agent/refund:create'), ('CASE_OFFICER', 'agent/payment:record'), ('CASE_MANAGER', 'agent/payment:record')
      on conflict do nothing`);
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, trust_details, updated_by, updated_at) values ('${f}', 'Trust account (Sample)', 'seed:FO-7tm', now())`);
  const audits = (action: string) => Number(sql(`select count(*) from audit_event where action = '${action}'`));
  const entries = (where = "true") => Number(sql(`select count(*) from money_trust_entry where ${where}`));
  const caseBalance = (party: string, caseId: string | null) => Number(sql(`select coalesce(sum(amount_minor), 0) from money_trust_entry where coalesce(person_id, company_id) = '${party}' and case_id ${caseId ? `= '${caseId}'` : "is null"}`));
  let k = 0;
  const deposit = async (personId: string, caseId: string | null, amountMinor: number, method = "E_TRANSFER", t = tR) => {
    const r = await call(t, "POST", "/deposits", { personId, ...(caseId ? { caseId } : {}), method, amountMinor, currency: "CAD", idempotencyKey: `fo7tm-dep-${++k}` });
    if (r.status !== 201) throw new Error(`deposit: ${JSON.stringify(r.body)}`); return r.body;
  };
  const move = (body: Record<string, unknown>, t = tR) => call(t, "POST", "/moves-to-case", { currency: "CAD", reason: "Retainer signed for this case (Sample)", idempotencyKey: `fo7tm-mv-${++k}`, ...body });
  const whole = (party: string) => Number(sql(`select coalesce((select balance_after_minor from money_trust_entry where person_id = '${party}' and currency = 'CAD' order by seq desc limit 1), 0)`));
  const minBefore = (party: string) => Number(sql(`select coalesce(min(s), 0) from (select sum(amount_minor) over (order by seq) s from money_trust_entry where person_id = '${party}' and case_id is null) x`));

  // ------------------------------------------------------------------------------------------------- MV6: trust off
  const offB = await Promise.all([move({ personId: PB, caseId: CASE_B, amountMinor: 100 }, tS), call(tS, "GET", `/moves-to-case/cases?personId=${PB}`)]);
  ok("FO-7tm MV6 fail: firm B UNANSWERED with nothing held: the move and its picker answer 404 (the route does not answer), nothing written",
    offB.every((r) => r.status === 404) && entries() === 0, offB.map((r) => [r.status, r.body]));
  const on = await call(tR, "PUT", "/answer", { answer: "YES" });
  const picker = await call(tR, "GET", `/moves-to-case/cases?personId=${PA}`);
  ok("FO-7tm MV6 pass: firm A answers Yes; the picker answers client a's own two cases by number, never client c's",
    on.status === 200 && picker.status === 200 && JSON.stringify(picker.body.items.map((x: { caseLabel: string }) => x.caseLabel)) === JSON.stringify(["C-2026-07201", "C-2026-07202"]), [on.status, picker.body]);

  // --------------------------------------------------------------------------------------- MV1: more than is held
  await deposit(PA, null, 100000);
  const n1 = entries(), w1 = whole(PA);
  const over = await move({ personId: PA, caseId: CASE, amountMinor: 100001 });
  ok("FO-7tm MV1 fail: moving 1,000.01 with 1,000.00 held before a case is refused in words (409 NOT_AVAILABLE, \"Only CAD 1,000.00 is available\"), nothing written",
    over.status === 409 && over.body.code === "NOT_AVAILABLE" && /Only CAD 1,000\.00 is available/.test(over.body.detail) && entries() === n1 && audits("trust_money.moved_to_case") === 0, over.body);
  const okMove = await move({ personId: PA, caseId: CASE, amountMinor: 40000 });
  const pair = sql(`select string_agg(amount_minor || '@' || coalesce(case_id::text, 'none') || '@' || (moved_from_entry_id is not null), ',' order by seq) from money_trust_entry where person_id = '${PA}' and kind = 'MOVE_TO_CASE'`);
  const linked = sql(`select count(*) from money_trust_entry p join money_trust_entry m on m.id = p.moved_from_entry_id where p.id = '${okMove.body?.toEntryId}' and m.id = '${okMove.body?.fromEntryId}' and m.case_id is null and m.amount_minor = -40000`);
  ok("FO-7tm MV1 pass: moving 400.00 writes the pair (−400.00 before a case, +400.00 on the case naming it), the client's total trust is unchanged and the case's balance rises by 400.00",
    okMove.status === 201 && pair === `-40000@none@false,40000@${CASE}@true` && linked === "1" && whole(PA) === w1 && caseBalance(PA, CASE) === 40000 && caseBalance(PA, null) === 60000
    && okMove.body.beforeCaseMinor === 60000 && okMove.body.onCaseMinor === 40000, { status: okMove.status, body: okMove.body, pair });

  // ------------------------------------------------------------------------------------------ MV7: audit line, C5
  const line = sql(`select summary || '|' || (detail->>'fromEntryId') || '|' || (detail->>'reason_after') from audit_event where action = 'trust_money.moved_to_case'`);
  ok("FO-7tm MV7 pass: one audit line (trust_money.moved_to_case) names the move's − half, the amount and the reason",
    audits("trust_money.moved_to_case") === 1 && line === `CAD 400.00 moved from before a case to a case for Client a Sample.|${okMove.body?.fromEntryId}|Retainer signed for this case (Sample)`, line);
  const n7 = entries();
  // user-O holds agent/payment:record here (the seed above) but sees no case and no client: C5's 404, never the guard's 403.
  const unseen = await move({ personId: PA, caseId: CASE, amountMinor: 100 }, tO);
  const unseenPicker = await call(tO, "GET", `/moves-to-case/cases?personId=${PA}`);
  const unseenKey = await move({ personId: PA, caseId: CASE, amountMinor: 100, idempotencyKey: `fo7tm-unseen-${k}` }, tO);
  const noKey = await call(tR, "POST", "/moves-to-case", { personId: PA, caseId: CASE, currency: "CAD", amountMinor: 100, reason: "Sample" });
  const noReason = await move({ personId: PA, caseId: CASE, amountMinor: 100, reason: " " });
  ok("FO-7tm MV7 fail: a staff member holding the key who sees neither the client nor the case gets 404 on the move (twice) and on the picker; no idempotency key or an empty reason is a field error (422); nothing written",
    unseen.status === 404 && unseenKey.status === 404 && unseenPicker.status === 404 && noKey.status === 422 && noReason.status === 422 && entries() === n7 && audits("trust_money.moved_to_case") === 1, [unseen.status, unseenKey.status, unseenPicker.status, noKey.status, noReason.status]);

  // ------------------------------------------------------------------------------------ MV2: another person's case
  const n2 = entries();
  const other = await move({ personId: PA, caseId: CASE_C, amountMinor: 1000 });
  ok("FO-7tm MV2 fail: a case of another client (client c's) is refused (422 \"This case is another client's\"), nothing written",
    other.status === 422 && /another client's/.test(JSON.stringify(other.body)) && entries() === n2, other.body);
  const own2 = await move({ personId: PA, caseId: CASE2, amountMinor: 1000 });
  ok("FO-7tm MV2 pass: the same amount to the client's own second case is moved (201)", own2.status === 201 && caseBalance(PA, CASE2) === 1000, own2.body);

  // ------------------------------------------------------------------------------------------ MV3: firm B's person
  const n3 = entries();
  const fb = await Promise.all([move({ personId: PB, caseId: CASE, amountMinor: 100 }), move({ personId: PA, caseId: CASE_B, amountMinor: 100 }), call(tR, "GET", `/moves-to-case/cases?personId=${PB}`)]);
  ok("FO-7tm MV3 fail: firm B's person (and firm B's case, and its picker) from firm A's Owner → 404, nothing written",
    fb.every((r) => r.status === 404) && entries() === n3, fb.map((r) => [r.status, r.body?.detail]));
  const sB = await call(tS, "PUT", "/answer", { answer: "YES" });
  const depB = await deposit(PB, null, 5000, "E_TRANSFER", tS);
  const mvB = await move({ personId: PB, caseId: CASE_B, amountMinor: 5000 }, tS);
  ok("FO-7tm MV3 pass: firm B's Owner moves firm B's own client's money to its case (201)", sB.status === 200 && !!depB && mvB.status === 201 && caseBalance(PB, CASE_B) === 5000, mvB.body);

  // ------------------------------------------------------------------------------------------ MV4: two moves at once
  const b4 = caseBalance(PA, null);   // 590.00 left before a case
  const both = await Promise.all([move({ personId: PA, caseId: CASE, amountMinor: 40000 }), move({ personId: PA, caseId: CASE2, amountMinor: 40000 })]);
  const codes = both.map((r) => r.status).sort();
  ok("FO-7tm MV4 fail: two moves of 400.00 at once with 590.00 held before a case: one is moved, the other refused (409 NOT_AVAILABLE, \"Only CAD 190.00 is available\"); the money before a case never goes below zero",
    b4 === 59000 && JSON.stringify(codes) === "[201,409]" && both.some((r) => r.status === 409 && /Only CAD 190\.00 is available/.test(r.body.detail)) && caseBalance(PA, null) === 19000 && minBefore(PA) >= 0 && whole(PA) === 100000, { b4, both: both.map((r) => [r.status, r.body]) });
  const many = await Promise.all(Array.from({ length: 6 }, (_, i) => move({ personId: PA, caseId: i % 2 ? CASE : CASE2, amountMinor: 5000 })));
  ok("FO-7tm MV4 pass: six moves of 50.00 at once with 190.00 held: exactly three are moved and three refused; 40.00 stays before a case and the client's total is unchanged",
    many.filter((r) => r.status === 201).length === 3 && many.filter((r) => r.status === 409).length === 3 && caseBalance(PA, null) === 4000 && minBefore(PA) >= 0 && whole(PA) === 100000, many.map((r) => r.status));

  // ------------------------------------------------------------------------------------------ MV5: the idempotency key
  const n5 = entries(), a5 = audits("trust_money.moved_to_case");
  const body5 = { personId: PA, caseId: CASE, amountMinor: 1000, idempotencyKey: "fo7tm-same-key-0001" };
  const first = await move(body5), again = await move(body5);
  ok("FO-7tm MV5 pass: the same idempotency key twice writes once: 201 then 200 naming the same pair, one audit line",
    first.status === 201 && again.status === 200 && again.body.fromEntryId === first.body.fromEntryId && again.body.toEntryId === first.body.toEntryId && entries() === n5 + 2 && audits("trust_money.moved_to_case") === a5 + 1 && caseBalance(PA, null) === 3000, [first.status, again.status, first.body, again.body]);
  const twice = await Promise.all([move({ ...body5, idempotencyKey: "fo7tm-same-key-0002" }), move({ ...body5, idempotencyKey: "fo7tm-same-key-0002" })]);
  const changed = await move({ ...body5, amountMinor: 999 });
  const otherPerson = await move({ ...body5, personId: PC, caseId: CASE_C });
  ok("FO-7tm MV5 fail: the same key twice at once writes one pair (201 and 200); the key again with another amount, or for another client, is refused (409 KEY_USED), nothing more written",
    JSON.stringify(twice.map((r) => r.status).sort()) === "[200,201]" && changed.status === 409 && changed.body.code === "KEY_USED" && otherPerson.status === 409 && otherPerson.body.code === "KEY_USED" && entries() === n5 + 4 && caseBalance(PA, null) === 2000,
    { twice: twice.map((r) => [r.status, r.body]), changed: changed.body, otherPerson: otherPerson.body });
  // ------------------------------------------------------- P-607, P-694: a shortfall after a reversal caps the move
  const depC = await deposit(PC, CASE_C, 10000, "CHEQUE"), preC = await deposit(PC, null, 5000);
  const paidOut = await call(tR, "POST", "/refunds", { personId: PC, caseId: CASE_C, currency: "CAD", amountMinor: 10000, reason: "Case money returned (Sample)", method: "E_TRANSFER", reference: "FO7TM-RF-1", unclearedAcknowledged: true });
  if (paidOut.status !== 201) throw new Error(`refund: ${JSON.stringify(paidOut.body)}`);
  const caseEntry = sql(`select entry_id from (select id::text as entry_id from money_trust_entry where payment_id = '${depC.paymentId}') x`);
  sql(`insert into money_trust_entry (firm_id, person_id, case_id, kind, amount_minor, currency, corrects_entry_id, correction_kind, reason, created_by) values ('${A}', '${PC}', '${CASE_C}', 'CORRECTION', -10000, 'CAD', '${caseEntry}', 'RETURNED', 'Cheque returned (Sample)', 'seed:FO-7tm')`);
  const n8 = entries();
  const short = await move({ personId: PC, caseId: CASE_C, amountMinor: 1000 });
  ok("FO-7tm MV8 fail (P-607, P-694): client c holds 50.00 before a case but −50.00 in all once a cheque on the case, already refunded, comes back returned: a move is refused (409, \"Only CAD 0.00 is available\"), nothing written",
    !!preC && whole(PC) === -5000 && short.status === 409 && /Only CAD 0\.00 is available/.test(short.body.detail) && entries() === n8, [whole(PC), short.status, short.body]);
  const depC2 = await deposit(PC, null, 8000);
  const within = await move({ personId: PC, caseId: CASE_C, amountMinor: 3000 });
  ok("FO-7tm MV8 pass: after 80.00 more comes in before a case (30.00 in all), a move of 30.00 is moved and the total stays 30.00",
    !!depC2 && within.status === 201 && whole(PC) === 3000 && caseBalance(PC, null) === 10000, [within.status, within.body, whole(PC)]);
  // -------------------------------------------------------------------- break N2: a merged-away client's picker
  const PM = person(A, "m");
  sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${A}', 'P-07209', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${PM}', '${PM}', '${staffR}', 'seed:FO-7tm', now())`);
  const livePick = await call(tR, "GET", `/moves-to-case/cases?personId=${PM}`);
  sql(`set session_replication_role = replica; update fo_person set merged_into_id = '${PD}', merged_at = now() where id = '${PM}'`);
  const mergedPick = await call(tR, "GET", `/moves-to-case/cases?personId=${PM}`);
  ok("FO-7tm break N2: the picker answers a live client (200, no case yet) and refuses a merged-away one (409 PARTY_MERGED), never offering a case a move would refuse",
    livePick.status === 200 && livePick.body.items.length === 0 && mergedPick.status === 409 && mergedPick.body.code === "PARTY_MERGED", [livePick.status, mergedPick.status, mergedPick.body]);
} catch (e) {
  ok("FO-7tm: the check ran to the end", false, e instanceof Error ? e.stack : String(e));
} finally {
  await app?.close(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB], { stdio: "ignore" });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
