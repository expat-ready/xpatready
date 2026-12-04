// FO-7m (R1.58; BACKLOG row FO-7m; AG-6-74; P-600, P-603, P-900; legal reading Unconfirmed: no counsel): the monthly trust
// check, in the database (money_monthly_check, money_monthly_parts) and through its routes
//   GET  /api/front-office/money/monthly-check/parts?currency=&statementDate=
//   POST /api/front-office/money/monthly-check { currency, statementDate, bankBalanceMinor, inTransitMinor?, note? }
//   GET  /api/front-office/money/monthly-check/history?currency=&pageSize=&after=   and   …/history.csv
// (agent/payment:record). Every line of the row's Done when, each a pass and a fail:
//   DW1 AG-6-74's worked figures (169.50 + 0 − 5.22 − 0 = 164.28) save with difference 0;
//   DW2 a difference of CAD 20 without a note asks for a note;
//   DW3 a check for an earlier date uses balances (and moves) at that date;
//   DW5 two currencies give two checks;
//   DW6 a saved check refuses update and delete; the computed parts are the database's;
//   DW8 firm A never reads firm B's checks; the key; the page size;
//   DW7 trust off: 404.
// A scratch database (every migration), a Nest app of PF-4's guard, PF-12's walls and this feature, with the local
// sign-in stand-in. Ledger rows are seeded in SQL (as FO-7mv's check). "Fees not yet covered" has no source in R1 (no card
// into trust, P-567 (3)), so DW1 replaces money_monthly_fees in the scratch database to give AG-6-74's 5.22. No network,
// no model call (US$0). Amounts are Sample, but for AG-6-74's worked figures. Dropped at the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo7m_monthly_check.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo7m_scratch_${process.pid}`, urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const psql = (args: string[]) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => psql(["-Atc", q]).split("\n").filter(Boolean).at(-1) ?? "";
const refused = (q: string, re: RegExp) => { try { psql(["-Atc", q]); return false; } catch (e) { const err = String((e as { stderr?: string }).stderr ?? e); if (!re.test(err)) console.log(`      (refused otherwise: ${err.split("\n")[0]})`); return re.test(err); } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
type Res = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
let app: { close(): Promise<void> } | null = null;
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  process.env.DATABASE_URL = urlOf(DB);
  for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "APP_DATABASE_URL"]) delete process.env[k];
  const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
  const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
  const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
  const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
  const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
  const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
  const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
  const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
  const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
  const checks = (await import("../api/src/features/client-money-monthly-check.ts")).default;
  const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  const local = new LocalIdentity("fo7m-check-signing-key-0123456789abcdef", () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MAIL_PORT, useValue: fakeMail() }, ...checks.providers];
  @Module({ controllers: [PlatformIdentityController, ...checks.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}/api`;
  const call = async (token: string, method: string, path: string, body?: unknown): Promise<Res> => {
    const r = await fetch(`${base}/front-office/money/monthly-check${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b, text: t };
  };
  const signIn = async (actorId: string, firmKey: string) => {
    const r = await fetch(`${base}/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
    const b = await r.json() as { token?: string }; if (!b.token) throw new Error(JSON.stringify(b)); return b.token;
  };

  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  // user-R: sample-firm's Owner (agent/payment:record); user-O: a Case Officer, without it; user-S: sample-solo's Owner.
  const tR = await signIn("user-R", "sample-firm"), tO = await signIn("user-O", "sample-firm"), tS = await signIn("user-S", "sample-solo");
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, trust_details, updated_by, updated_at) values ('${f}', 'Trust account (Sample)', 'seed:FO-7m', now())`);
  const answer = (f: string, a: string) => sql(`update money_payment_settings set trust_answer = '${a}', trust_answered_by = 'user-O' where firm_id = '${f}'`);
  const P1 = randomUUID(), P2 = randomUUID(), P3 = randomUUID(), PB = randomUUID();
  let n = 0;
  // A deposit into trust (cleared), its entry created at `at` (the ledger's own time is the database's: set afterwards
  // with triggers off, the only way to place a fact in the past).
  const deposit = (f: string, pid: string, amount: number, at: string, cur = "CAD") => {
    const p = randomUUID();
    const e = sql(`insert into money_payment (id, firm_id, method, amount_minor, currency, received_into, received_at, idempotency_key, recorded_by, cleared) values ('${p}', '${f}', 'E_TRANSFER', ${amount}, '${cur}', 'TRUST', now(), 'key-fo7m-${String(++n).padStart(6, "0")}', 'user-R', true);
      insert into money_trust_entry (firm_id, person_id, kind, amount_minor, currency, payment_id, created_by) values ('${f}', '${pid}', 'DEPOSIT', ${amount}, '${cur}', '${p}', 'user-R') returning id`);
    sql(`set session_replication_role = replica; update money_trust_entry set created_at = '${at}' where id = '${e}'; update money_payment set created_at = '${at}' where id = '${p}'`);
    return e;
  };
  const checksOf = (f: string) => Number(sql(`select count(*) from money_monthly_check where firm_id = '${f}'`));
  const parts = (token: string, currency: string | undefined, statementDate: string) => call(token, "GET", `/parts?${new URLSearchParams({ ...(currency ? { currency } : {}), statementDate })}`);
  const save = (token: string, body: Record<string, unknown>) => call(token, "POST", "", { currency: "CAD", statementDate: "2026-11-30", ...body });
  const EARLY = "2026-11-20T12:00:00Z";

  // ------------------------------------------------------------------------------------------------- DW7: trust off
  const off = await Promise.all([parts(tS, "CAD", "2026-11-30"), save(tS, { bankBalanceMinor: 0 }), call(tS, "GET", "/history")]);
  ok("FO-7m DW7 fail: firm B with trust unanswered and nothing held: parts, save and history all answer 404, nothing saved",
    off.every((r) => r.status === 404) && checksOf(B) === 0, off.map((r) => [r.status, r.body?.code]));
  answer(B, "YES"); deposit(B, PB, 60000, EARLY); answer(B, "NO");
  const heldNo = await parts(tS, "CAD", "2026-11-30");
  ok("FO-7m DW7 pass: firm B answered No but holds CAD 600.00: the check answers (AG-6-59 rule 6) with case balances 600.00",
    heldNo.status === 200 && heldNo.body.caseBalancesMinor === 60000, [heldNo.status, heldNo.body]);

  // --------------------------------------------------------------------------- DW1: AG-6-74's worked figures
  answer(A, "YES");
  deposit(A, P1, 10000, EARLY); deposit(A, P2, 6950, EARLY);   // case and pre-case balances: CAD 169.50
  sql(`create or replace function money_monthly_fees(f uuid, cur "MoneyCurrency", a timestamptz) returns bigint language sql stable as $$ select case when cur = 'CAD' then 522::bigint else 0::bigint end $$`.replace("cur = 'CAD'", `cur = 'CAD' and f = '${A}'`));
  const p1 = await parts(tR, "CAD", "2026-11-30");
  ok("FO-7m DW1 pass: at 30 Nov the parts are case balances 169.50, waiting 0, fees not yet covered 5.22 (AG-6-74 rule 3; firm A's stand-in fee source), cut at the end of 30 Nov in the firm's zone (America/Toronto: 05:00 UTC on 1 Dec)",
    p1.status === 200 && p1.body.caseBalancesMinor === 16950 && p1.body.waitingToMoveMinor === 0 && p1.body.feesNotCoveredMinor === 522 && p1.body.asOf === "2026-12-01T05:00:00.000Z", p1.body);
  const s1 = await save(tR, { bankBalanceMinor: 16428 });
  ok("FO-7m DW1 pass: typed 164.28 → saved: expected 164.28 (169.50 + 0 − 5.22 − 0), difference 0, no note needed, by the person, one audit line",
    s1.status === 201 && s1.body.expectedMinor === 16428 && s1.body.differenceMinor === 0 && s1.body.note === null && s1.body.inTransitMinor === 0 && /^staff:/.test(s1.body.savedBy)
    && sql(`select count(*) from audit_event where action = 'money_monthly_check.saved' and entity_key = '${s1.body.id}'`) === "1", s1.body);
  const n1 = checksOf(A), s1f = await save(tR, { bankBalanceMinor: 16429 });
  ok("FO-7m DW1 fail: typed 164.29 → a difference of 0.01 with no note is refused (422 NOTE_NEEDED, \"Add a short note about the difference\"), nothing saved",
    s1f.status === 422 && s1f.body.code === "NOTE_NEEDED" && s1f.body.differenceMinor === 1 && /Add a short note about the difference/.test(s1f.body.detail) && checksOf(A) === n1, s1f.body);

  // ------------------------------------------------------------------------------------------- DW2: the note
  const s2f = await save(tR, { bankBalanceMinor: 18428, note: "   " });
  ok("FO-7m DW2 fail: a CAD 20.00 difference without a note (blank is none) asks for a note (422 NOTE_NEEDED, field note), nothing saved",
    s2f.status === 422 && s2f.body.code === "NOTE_NEEDED" && s2f.body.fields?.note && /CAD 20\.00/.test(s2f.body.detail) && checksOf(A) === n1, s2f.body);
  ok("FO-7m DW2 fail: the database refuses it too: an insert with a difference and no note is refused by the save trigger",
    refused(`insert into money_monthly_check (firm_id, currency, statement_date, as_of, bank_balance_minor, saved_by) values ('${A}', 'CAD', '2026-11-30', '2026-12-01T05:00:00Z', 18428, 'staff:x')`, /a difference of 2000 needs a short note/));
  const s2 = await save(tR, { bankBalanceMinor: 18428, note: "Bank fee not yet recorded" });
  ok("FO-7m DW2 pass: with a note the CAD 20.00 difference is saved, shown, never blocked (AG-6 Rule 7)",
    s2.status === 201 && s2.body.differenceMinor === 2000 && s2.body.note === "Bank fee not yet recorded" && checksOf(A) === n1 + 1, s2.body);

  // ------------------------------------------------------------------------------------- DW3: at that date
  const cut = "2026-12-01T05:00:00Z";   // the end of 30 Nov in America/Toronto
  deposit(A, P1, 700, "2026-12-01T04:59:00Z");   // 23:59 on 30 Nov in the firm's zone
  deposit(A, P1, 300, "2026-12-01T05:01:00Z");   // 00:01 on 1 Dec
  const d30 = await parts(tR, "CAD", "2026-11-30"), d01 = await parts(tR, "CAD", "2026-12-01"), d29 = await parts(tR, "CAD", "2026-11-19");
  ok("FO-7m DW3 pass: a deposit at 23:59 on the statement date (firm's zone) is counted: 30 Nov shows 169.50 + 7.00",
    d30.status === 200 && d30.body.caseBalancesMinor === 17650 && d30.body.asOf === new Date(cut).toISOString(), d30.body);
  ok("FO-7m DW3 fail: one at 00:01 the next day is not counted on 30 Nov, only from 1 Dec (179.50); a check for 19 Nov, before any entry, shows 0",
    d01.body.caseBalancesMinor === 17950 && d30.body.caseBalancesMinor !== d01.body.caseBalancesMinor && d29.body.caseBalancesMinor === 0, [d30.body, d01.body, d29.body]);
  // Waiting to move at a date: trust pays an invoice of CAD 50.00 (20 Nov); moves by their bank transfer date.
  const inv = randomUUID();
  sql(`insert into money_invoice (id, firm_id, person_id, currency, due_date, created_by, updated_at) values ('${inv}', '${A}', '${P1}', 'CAD', '2026-12-15', 'user-R', now());
    insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, currency) values ('${A}', '${inv}', 1, 'FEE', 'Consultation', 1, 5000, 5000, 'CAD');
    update money_invoice set issued_at = now(), issued_by = 'user-R' where id = '${inv}'`);
  const w = sql(`insert into money_trust_entry (firm_id, person_id, kind, amount_minor, currency, invoice_id, created_by) values ('${A}', '${P1}', 'WITHDRAWAL_TO_INVOICE', -5000, 'CAD', '${inv}', 'user-R') returning id`);
  sql(`set session_replication_role = replica; update money_trust_entry set created_at = '${EARLY}' where id = '${w}'`);
  const batch = (amount: number, day: string, src = w, kind = "TRUST_APPLIED") => { const b = randomUUID();
    sql(`begin; insert into money_move_batch (id, firm_id, currency, direction, transfer_date, recorded_by) values ('${b}', '${A}', 'CAD', 'TRUST_TO_OPERATING', '${day}', 'user-R');
      insert into money_move_line (firm_id, batch_id, kind, direction, currency, amount_minor, source_entry_id) values ('${A}', '${b}', '${kind}', 'TRUST_TO_OPERATING', 'CAD', ${amount}, '${src}'); commit`);
    return b; };
  const b30 = batch(3000, "2026-11-30"); batch(2000, "2026-12-01");
  const m30 = await parts(tR, "CAD", "2026-11-30"), m01 = await parts(tR, "CAD", "2026-12-01");
  ok("FO-7m DW3 pass: a move whose bank transfer date is on the statement date counts as moved: 30 Nov waits 20.00 of the 50.00 (trust → operating, added)",
    m30.body.waitingToMoveMinor === 2000 && m30.body.caseBalancesMinor === 12650, m30.body);
  ok("FO-7m DW3 fail: a move dated the next day leaves its amount waiting on 30 Nov; on 1 Dec nothing waits",
    m01.body.waitingToMoveMinor === 0 && m30.body.waitingToMoveMinor !== m01.body.waitingToMoveMinor, [m30.body, m01.body]);
  sql(`insert into money_move_batch (firm_id, currency, direction, transfer_date, undoes_batch_id, reason, recorded_by) values ('${A}', 'CAD', 'TRUST_TO_OPERATING', '2026-12-01', '${b30}', 'Recorded the wrong bank transfer', 'user-R')`);
  const u30 = await parts(tR, "CAD", "2026-11-30"), u01 = await parts(tR, "CAD", "2026-12-01");
  ok("FO-7m DW3 pass/fail: a batch undone the day after still counts as moved on 30 Nov (20.00 waiting), and as undone on 1 Dec (30.00 waiting)",
    u30.body.waitingToMoveMinor === 2000 && u01.body.waitingToMoveMinor === 3000, [u30.body, u01.body]);
  const today = sql(`select to_char(now() at time zone 'America/Toronto', 'YYYY-MM-DD')`), yesterday = sql(`select to_char((now() at time zone 'America/Toronto')::date - 1, 'YYYY-MM-DD')`);
  // Lead 15 (round 3, LR-138): the screen's "today" is the firm's, as the server gives it, never the browser's.
  const hToday = await call(tR, "GET", "/history?pageSize=1");
  if (sql(`select count(*) from platform_firm_setting where firm_id = '${A}' and key = 'platform.time_zone'`) !== "0") { console.error("STOP  firm A already has a time zone setting"); process.exit(2); }
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.time_zone', '"Pacific/Kiritimati"', 'fo7m')`);
  const kToday = sql(`select to_char(now() at time zone 'Pacific/Kiritimati', 'YYYY-MM-DD')`), hKiri = await call(tR, "GET", "/history?pageSize=1");
  sql(`delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.time_zone' and changed_by = 'fo7m'`);
  ok("FO-7m round 3 pass/fail (LR-138): the history read gives the firm's today in its zone (Toronto, then Pacific/Kiritimati), the date the screen's latest statement date is counted from",
    hToday.body.today === today && hKiri.body.today === kToday, [hToday.body.today, today, hKiri.body.today, kToday]);
  const tNow = await parts(tR, "CAD", yesterday);   // nothing in this check happened after yesterday, so yesterday's parts are today's
  const view = Number(sql(`select coalesce(sum(case when direction = 'TRUST_TO_OPERATING' then open_minor else -open_minor end), 0) from money_to_move where firm_id = '${A}' and currency = 'CAD'`));
  ok("FO-7m DW3 pass: at the last ended day, the waiting part agrees with the To move list now (money_to_move), the one rule read twice", tNow.body.waitingToMoveMinor === view && view === 3000, [tNow.body, view]);
  const future = await parts(tR, "CAD", "2999-01-01"), notEnded = await save(tR, { statementDate: today, bankBalanceMinor: 0, note: "Sample" });
  ok("FO-7m DW3 fail: a statement date after today, or today (the day has not ended: break m5), is refused (422 naming statementDate), nothing saved",
    future.status === 422 && JSON.stringify(future.body).includes("statementDate") && notEnded.status === 422 && JSON.stringify(notEnded.body.fields ?? {}).includes("statementDate")
    && sql(`select count(*) from money_monthly_check where statement_date >= '${today}'`) === "0", [future.body, notEnded.body]);
  ok("FO-7m DW3 fail: the database refuses a cut-off still to come (the statement date has not ended)",
    refused(`insert into money_monthly_check (firm_id, currency, statement_date, as_of, bank_balance_minor, note, saved_by) values ('${A}', 'CAD', '${today}', money_monthly_as_of('${today}'::date, 'America/Toronto'), 0, 'x', 'staff:x')`, /has not ended/));

  // ------------------------------------------------------------------------------------------ DW5: currencies
  deposit(A, P3, 4200, EARLY, "USD");
  const cad = await parts(tR, "CAD", "2026-11-30"), usd = await parts(tR, "USD", "2026-11-30");
  const su = await save(tR, { currency: "USD", bankBalanceMinor: 4200 });
  const hist = await call(tR, "GET", "/history"), hUsd = await call(tR, "GET", "/history?currency=USD");
  ok("FO-7m DW5 pass: a firm with CAD and USD trust gets two checks, each with only its own currency's parts (USD 42.00, never added to CAD)",
    usd.body.caseBalancesMinor === 4200 && usd.body.feesNotCoveredMinor === 0 && cad.body.caseBalancesMinor === 12650 && su.status === 201 && su.body.differenceMinor === 0
    && hist.status === 200 && new Set(hist.body.items.map((x: { currency: string }) => x.currency)).size === 2 && hUsd.body.items.length === 1 && hUsd.body.items[0].currency === "USD", [cad.body, usd.body, su.body, hUsd.body]);
  const noCur = await parts(tR, undefined, "2026-11-30");
  ok("FO-7m DW5 fail: a request with no currency is refused (422 naming currency): a check is always of one currency",
    noCur.status === 422 && JSON.stringify(noCur.body.fields ?? {}).includes("currency"), noCur.body);

  // ------------------------------------------------------------- break M1, m1: figures out of range, a null character
  const nBig = checksOf(A), big1 = await save(tR, { bankBalanceMinor: 3_000_000_000, note: "big" }), big2 = await save(tR, { bankBalanceMinor: 2_000_000_000, inTransitMinor: 2_000_000_000, note: "big" });
  ok("FO-7m break M1 fail: a typed figure above CAD 20,000,000.00 is refused (422 naming bankBalanceMinor); a difference the database cannot hold (above 21,474,836.47) is a 422 TOO_LARGE in words, never a 500; nothing saved",
    big1.status === 422 && JSON.stringify(big1.body.fields ?? {}).includes("bankBalanceMinor") && big2.status === 422 && big2.body.code === "TOO_LARGE" && checksOf(A) === nBig, [big1.status, big1.body?.code, big2.status, big2.body]);
  const nul = await save(tR, { bankBalanceMinor: 18428, note: `Bank fee${String.fromCharCode(0)}` });
  ok("FO-7m break m1 fail: a note holding a null character is refused on the note field (422), never a 404", nul.status === 422 && JSON.stringify(nul.body.fields ?? {}).includes("note") && checksOf(A) === nBig, [nul.status, nul.body]);

  // --------------------------------------------------------------------- DW6: insert-only, the database's parts
  const fixed = sql(`insert into money_monthly_check (firm_id, currency, statement_date, as_of, bank_balance_minor, case_balances_minor, waiting_to_move_minor, note, saved_by)
    values ('${A}', 'CAD', '2026-11-30', '${cut}', 1, 999999, 999999, 'Sample', 'staff:x') returning case_balances_minor || '|' || waiting_to_move_minor || '|' || fees_not_covered_minor || '|' || expected_minor || '|' || difference_minor`);
  ok("FO-7m DW6 pass: the caller's case balances and waiting (9,999.99 each) are replaced by the database's (at 30 Nov: 126.50, 20.00, fees 5.22; expected 141.28, difference −141.27)",
    fixed === "12650|2000|522|14128|-14127", fixed);
  ok("FO-7m DW6 fail: a saved check refuses UPDATE, DELETE and TRUNCATE (insert-only)",
    refused(`update money_monthly_check set note = 'changed' where id = '${s1.body.id}'`, /rows are never changed or removed/)
    && refused(`delete from money_monthly_check where id = '${s1.body.id}'`, /rows are never changed or removed/)
    && refused(`truncate money_monthly_check`, /rows are never changed or removed/) && sql(`select note is null from money_monthly_check where id = '${s1.body.id}'`) === "t");
  ok("FO-7m DW6 fail: a cut-off that is not the end of the statement date is refused by the database",
    refused(`insert into money_monthly_check (firm_id, currency, statement_date, as_of, bank_balance_minor, note, saved_by) values ('${A}', 'CAD', '2026-11-30', '2026-11-20T00:00:00Z', 1, 'x', 'staff:x')`, /is not the end of 2026-11-30/));

  // ---------------------------------------------------------------------------- DW8: walls, keys, paging, CSV
  const sb = await call(tS, "POST", "", { currency: "CAD", statementDate: "2026-11-30", bankBalanceMinor: 60000 });
  const hA = await call(tR, "GET", "/history?pageSize=200"), hB = await call(tS, "GET", "/history");
  const aIds = new Set(hA.body.items.map((x: { id: string }) => x.id));
  ok("FO-7m DW8 pass: firm B saves its own check (CAD 600.00, difference 0) and reads only it",
    sb.status === 201 && sb.body.differenceMinor === 0 && hB.body.items.length === 1 && hB.body.items[0].id === sb.body.id, [sb.body, hB.body]);
  ok("FO-7m DW8 fail: firm A never reads firm B's check (its history has none of B's ids; B's has none of A's)",
    hA.status === 200 && !aIds.has(sb.body.id) && hA.body.items.length === checksOf(A) && !hB.body.items.some((x: { id: string }) => aIds.has(x.id)), [hA.body.items.length, checksOf(A)]);
  const walled = sql(`set role xr_app; select set_config('app.firm_id', '${B}', false); select count(*) from money_monthly_check where firm_id = '${A}'`);
  ok("FO-7m DW8 fail: under PF-12's wall, firm B's session sees none of firm A's rows in the table itself", walled === "0", walled);
  const noKey = await Promise.all([parts(tO, "CAD", "2026-11-30"), save(tO, { bankBalanceMinor: 1 }), call(tO, "GET", "/history")]);
  ok("FO-7m DW8 fail: without agent/payment:record (a Case Officer) every route answers 403", noKey.every((r) => r.status === 403), noKey.map((r) => r.status));
  const big = await call(tR, "GET", "/history?pageSize=500"), one = await call(tR, "GET", "/history?pageSize=1"), next = await call(tR, "GET", `/history?pageSize=1&after=${one.body.next}`);
  ok("FO-7m DW8 pass/fail: page size 500 → 422; size 1 pages newest statement date first, the cursor gives the next without a repeat",
    big.status === 422 && one.body.items.length === 1 && one.body.items[0].statementDate === "2026-11-30" && !!one.body.next && next.body.items.length === 1 && next.body.items[0].id !== one.body.items[0].id, [big.status, one.body, next.body]);
  sql(`insert into money_monthly_check (firm_id, currency, statement_date, as_of, bank_balance_minor, note, saved_by) values ('${A}', 'CAD', '2026-10-31', '2026-11-01T04:00:00Z', 100, '=HYPERLINK("x")', 'staff:x')`);
  const csv = await call(tR, "GET", "/history.csv?currency=CAD"), lines = csv.text.replace(String.fromCharCode(0xfeff), "").trim().split("\r\n");
  ok("FO-7m step (5) pass: the history exports as CSV: a header and one line per saved CAD check, amounts as plain decimals, the oldest first",
    csv.status === 200 && lines[0]!.startsWith("statement_date,currency,bank_balance") && lines.length === 1 + Number(sql(`select count(*) from money_monthly_check where firm_id = '${A}' and currency = 'CAD'`))
    && lines[1]!.startsWith("2026-10-31,CAD,1.00,0.00,") && lines.some((l) => l.startsWith("2026-11-30,CAD,164.28,169.50,0.00,5.22,0.00,164.28,0.00,")), lines.slice(0, 4));
  ok("FO-7m step (5) fail: a note that starts like a formula is made inert in the CSV, and firm B's check is not in firm A's file",
    lines[1]!.includes(`"'=HYPERLINK(""x"")"`) && !lines.some((l) => l.includes("600.00")), lines[1]);

  // --------------------------------------------------- DW4: the other two To move sources, each at a date (review I2)
  const P4 = randomUUID(), P5 = randomUUID(), before25 = (await parts(tR, "CAD", "2026-11-25")).body, before20 = (await parts(tR, "CAD", "2026-11-20")).body;
  deposit(A, P4, 20000, EARLY);
  const inv4 = randomUUID();
  sql(`insert into money_invoice (id, firm_id, person_id, currency, due_date, created_by, updated_at) values ('${inv4}', '${A}', '${P4}', 'CAD', '2026-12-15', 'user-R', now());
    insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, currency) values ('${A}', '${inv4}', 1, 'FEE', 'Consultation', 1, 10000, 10000, 'CAD');
    update money_invoice set issued_at = now(), issued_by = 'user-R' where id = '${inv4}'`);
  const w4 = sql(`insert into money_trust_entry (firm_id, person_id, kind, amount_minor, currency, invoice_id, created_by) values ('${A}', '${P4}', 'WITHDRAWAL_TO_INVOICE', -10000, 'CAD', '${inv4}', 'user-R') returning id`);
  sql(`set session_replication_role = replica; update money_trust_entry set created_at = '${EARLY}' where id = '${w4}'`);
  batch(10000, "2026-11-21", w4);
  // A credit note of 40.00 on that trust-paid, moved invoice, "Move back to trust" (FO-7a2 rule 2c), on 22 Nov: the client's
  // trust balance is 40.00 higher at once and 40.00 must move operating → trust.
  sql(`insert into money_credit_note (firm_id, invoice_id, amount_minor, currency, "full", reason, created_by, overpaid_choice, overpaid_minor, overpaid_entry_id) values ('${A}', '${inv4}', 4000, 'CAD', false, 'Service cancelled', 'user-R', 'OVERPAID_TO_TRUST', 4000, '${w4}')`);
  sql(`set session_replication_role = replica; update money_credit_note set created_at = '2026-11-22T12:00:00Z' where invoice_id = '${inv4}';
    update money_trust_entry set created_at = '2026-11-22T12:00:00Z' where person_id = '${P4}' and created_at > now() - interval '10 minutes'`);
  // Money received into trust that belonged in operating (WRONG_ACCOUNT, AG-6-69 rule 2) on 21 Nov, moved on 27 Nov.
  const d5 = deposit(A, P5, 3000, EARLY);
  const wa = sql(`insert into money_trust_entry (firm_id, person_id, kind, amount_minor, currency, corrects_entry_id, correction_kind, reason, created_by) values ('${A}', '${P5}', 'CORRECTION', -3000, 'CAD', '${d5}', 'WRONG_ACCOUNT', 'Paid into the wrong account', 'user-R') returning id`);
  sql(`set session_replication_role = replica; update money_trust_entry set created_at = '2026-11-21T12:00:00Z' where id = '${wa}'`);
  const a25 = (await parts(tR, "CAD", "2026-11-25")).body, a28pre = (await parts(tR, "CAD", "2026-11-28")).body;
  batch(3000, "2026-11-27", wa, "WRONG_ACCOUNT");
  const a28 = (await parts(tR, "CAD", "2026-11-28")).body, a26 = (await parts(tR, "CAD", "2026-11-26")).body, a21 = (await parts(tR, "CAD", "2026-11-21")).body;
  ok("FO-7m DW4 pass: on 25 Nov the credit note's 40.00 owed back to trust is taken away (operating → trust) and the wrong-account 30.00 is added (trust → operating): waiting −10.00, case balances +140.00 (200.00 − 100.00 + 40.00, and 30.00 − 30.00)",
    a25.waitingToMoveMinor - before25.waitingToMoveMinor === -1000 && a25.caseBalancesMinor - before25.caseBalancesMinor === 14000, [before25, a25]);
  ok("FO-7m DW4 fail: the wrong-account move dated 27 Nov leaves its 30.00 waiting on 26 Nov and clears it from 28 Nov; on 21 Nov, before the credit note, nothing is owed back",
    a26.waitingToMoveMinor === a25.waitingToMoveMinor && a28.waitingToMoveMinor === a28pre.waitingToMoveMinor - 3000 && a21.waitingToMoveMinor - (await parts(tR, "CAD", "2026-11-21")).body.waitingToMoveMinor === 0
    && a21.caseBalancesMinor === before25.caseBalancesMinor + 10000, [a26, a28pre, a28, a21]);
  const a20 = (await parts(tR, "CAD", "2026-11-20")).body;
  ok("FO-7m DW4 fail: on 20 Nov, before the wrong-account correction (21 Nov) and the move (21 Nov), only the invoice's 100.00 waits; the 30.00 is not yet waiting",
    a20.waitingToMoveMinor - before20.waitingToMoveMinor === 10000 && a20.caseBalancesMinor - before20.caseBalancesMinor === 13000, [before20, a20]);
  const y2 = await parts(tR, "CAD", yesterday), view2 = Number(sql(`select coalesce(sum(case when direction = 'TRUST_TO_OPERATING' then open_minor else -open_minor end), 0) from money_to_move where firm_id = '${A}' and currency = 'CAD'`));
  ok("FO-7m DW4 pass: with all three sources open or moved, the last ended day's waiting still equals the To move list now, item kinds and directions together",
    y2.body.waitingToMoveMinor === view2 && Number(sql(`select count(*) from money_to_move where firm_id = '${A}' and direction = 'OPERATING_TO_TRUST'`)) === 1, [y2.body, view2]);
} catch (e) {
  ok("FO-7m: the check ran to the end", false, `${e instanceof Error ? e.stack : String(e)} ${(e as { stderr?: string }).stderr ?? ""}`.slice(-600));
} finally {
  await app?.close(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB], { stdio: "ignore" });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
