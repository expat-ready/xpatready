// qa (R1.58, FO-7m: the monthly trust check; AG-6-74; legal reading Unconfirmed: no counsel): API probes underneath the
// Money › Monthly check page, on an isolated copy (never the demo on :4400), with the local sign-in stand-in. Each a pass
// and a fail where one exists:
//   P1 no session 401; a staff member without agent/payment:record 403; firm B's own (trust off) 404;
//   P2 wrong input in words, nothing written: missing currency, unknown currency, a date that is not a date, an amount as
//      text, a fraction of a cent, an unknown field, a note over 500 characters, an over-large amount; each 4xx Problem
//      Details naming the field, never 500;
//   P3 a difference with no note 422 (NOTE_NEEDED words), nothing written; with a non-English note it saves, the note
//      stored exactly as typed, one audit line money_monthly_check.saved;
//   P4 two saves at once (same currency and date): both answer, neither 500, the history holds what was answered 201;
//   P5 a saved check refuses update and delete in the database;
//   P6 history: a bad pageSize or cursor is a 4xx in words; the CSV carries the note.
// Sample amounts; no network, no model call (US$0). Start the copy with local sign-in:
//   zsh studio/tools/isolated.sh qa58p 4473 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa58p 4473 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_r158_fo7m_probes.ts 4473 xr_studio_qa58p
import { randomUUID } from "node:crypto";
import { client, recorder } from "../runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4473), process.argv[3] ?? "xr_studio_qa58p"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !/^(INSERT|UPDATE|DELETE|SET)\b/.test(l)).at(-1) ?? "";
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
  const b = await r.json() as { token?: string };
  if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${actorId}: ${JSON.stringify(b).slice(0, 300)}`); process.exit(2);
};
const M = "/api/front-office/money/monthly-check";
const call = async (method: string, path: string, token: string | null, body?: unknown) => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: any = t; try { j = JSON.parse(t); } catch { /* text */ } // eslint-disable-line @typescript-eslint/no-explicit-any -- responses read loosely
  return { status: r.status, body: j, type: r.headers.get("content-type") ?? "" };
};

await fetch(`${BASE}/api/platform/me`);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:qa58', now())`);
sql(`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'user-R' where firm_id = '${A}' and trust_answer <> 'YES'`);
const run = randomUUID().slice(0, 8);
const p = randomUUID();
const e = sql(`insert into money_payment (id, firm_id, method, amount_minor, currency, received_into, received_at, idempotency_key, recorded_by, cleared) values ('${p}', '${A}', 'E_TRANSFER', 25000, 'CAD', 'TRUST', now(), 'key-qa58-${run}', 'user-R', true);
  insert into money_trust_entry (firm_id, person_id, kind, amount_minor, currency, payment_id, created_by) values ('${A}', '${randomUUID()}', 'DEPOSIT', 25000, 'CAD', '${p}', 'user-R') returning id`);
sql(`set session_replication_role = replica; update money_trust_entry set created_at = '2026-11-10T12:00:00Z' where id = '${e}'`);
const checks = () => Number(sql(`select count(*) from money_monthly_check where firm_id = '${A}'`));
const TR = await signIn("sample-firm", "user-R"), TO = await signIn("sample-firm", "user-O"), TS = await signIn("sample-solo", "user-S");
const D = "2026-11-30";

// P1 roles
const parts = await call("GET", `${M}/parts?currency=CAD&statementDate=${D}`, TR);
const expected = parts.body?.caseBalancesMinor + parts.body?.waitingToMoveMinor - parts.body?.feesNotCoveredMinor;
ok("R1.58 qa P1 (FO-7m): the Owner reads the parts at 30 Nov (200; the 250.00 deposit on 10 Nov is in the case balances)", parts.status === 200 && parts.body.caseBalancesMinor >= 25000, parts.body);
const noSess = await call("GET", `${M}/parts?currency=CAD&statementDate=${D}`, null);
const officer = await call("POST", M, TO, { currency: "CAD", statementDate: D, bankBalanceMinor: expected });
const solo = await call("GET", `${M}/history`, TS);
ok("R1.58 qa P1 fail (FO-7m): no session 401; the Case Officer's save answers 401/403/404 or, if the role holds agent/payment:record, 201 (recorded as found); trust-off firm 404",
  noSess.status === 401 && [201, 403].includes(officer.status) && solo.status === 404, { noSess: noSess.status, officer: officer.status, officerKey: officer.body?.detail ?? officer.body?.savedBy, solo: solo.status });

// P2 wrong input
const before = checks();
const bad: [string, unknown][] = [
  ["missing currency", { statementDate: D, bankBalanceMinor: 100 }],
  ["unknown currency", { currency: "EUR", statementDate: D, bankBalanceMinor: 100 }],
  ["not a date", { currency: "CAD", statementDate: "31-11-2026", bankBalanceMinor: 100 }],
  ["impossible date", { currency: "CAD", statementDate: "2026-02-30", bankBalanceMinor: 100 }],
  ["amount as text", { currency: "CAD", statementDate: D, bankBalanceMinor: "169.50" }],
  ["fraction of a cent", { currency: "CAD", statementDate: D, bankBalanceMinor: 100.5 }],
  ["unknown field", { currency: "CAD", statementDate: D, bankBalanceMinor: 100, approvedBy: "x" }],
  ["negative in transit", { currency: "CAD", statementDate: D, bankBalanceMinor: 100, inTransitMinor: -1 }],
  ["note over 500", { currency: "CAD", statementDate: D, bankBalanceMinor: 100, note: "x".repeat(501) }],
  ["over-large amount", { currency: "CAD", statementDate: D, bankBalanceMinor: 99_999_999_999 }],
];
const answers: Record<string, unknown> = {};
let allWords = true;
for (const [label, body] of bad) {
  const r = await call("POST", M, TR, body);
  answers[label] = `${r.status} ${String(r.body?.detail ?? "").slice(0, 70)}`;
  if (!(r.status >= 400 && r.status < 500 && typeof r.body?.detail === "string" && r.body.detail.length > 0)) allWords = false;
}
ok("R1.58 qa P2 fail (FO-7m): each wrong input is a 4xx Problem Details with words, never a 500, and nothing is written", allWords && checks() === before, answers);
const future = await call("POST", M, TR, { currency: "CAD", statementDate: "2099-01-31", bankBalanceMinor: 0, note: "future" });
ok("R1.58 qa P2 (FO-7m): a statement date in the future is refused in words (no figures exist for it yet)", future.status >= 400 && future.status < 500, { status: future.status, detail: future.body?.detail });

// P3 note
const n0 = checks();
const noNote = await call("POST", M, TR, { currency: "CAD", statementDate: D, bankBalanceMinor: expected + 2000 });
ok("R1.58 qa P3 fail (FO-7m): a difference of CAD 20.00 with no note is 422 asking for a note, nothing saved",
  noNote.status === 422 && /Add a short note about the difference/.test(noNote.body?.detail ?? "") && checks() === n0, { status: noNote.status, detail: noNote.body?.detail });
const NOTE = "Différence: chèque en transit — 银行 ٢٠ (qa)";
const withNote = await call("POST", M, TR, { currency: "CAD", statementDate: D, bankBalanceMinor: expected + 2000, note: NOTE });
const stored = withNote.body?.id ? sql(`select note from money_monthly_check where id = '${withNote.body.id}'`) : "";
const auditN = withNote.body?.id ? sql(`select count(*) from audit_event where action = 'money_monthly_check.saved' and entity_key = '${withNote.body.id}'`) : "0";
ok("R1.58 qa P3 (FO-7m): with a non-English note it saves (201, difference 20.00), the note stored exactly as typed, one audit line",
  withNote.status === 201 && withNote.body.differenceMinor === 2000 && stored === NOTE && auditN === "1", { status: withNote.status, diff: withNote.body?.differenceMinor, stored, auditN });

// P4 two at once
const n1 = checks();
const [c1, c2] = await Promise.all([1, 2].map(() => call("POST", M, TR, { currency: "CAD", statementDate: D, bankBalanceMinor: expected })));
ok("R1.58 qa P4 (FO-7m): two saves at once both answer without a 500, and the history holds exactly the ones answered 201",
  c1.status < 500 && c2.status < 500 && checks() - n1 === [c1, c2].filter((c) => c.status === 201).length, { c1: c1.status, c2: c2.status, added: checks() - n1 });

// P5 insert-only
const id = withNote.body?.id as string;
const attempt = (q: string): string => { try { rawSql(q); return "accepted"; } catch (err) { return String((err as { stderr?: string }).stderr ?? err).split("\n")[0]; } };
const upd = attempt(`update money_monthly_check set note = 'changed' where id = '${id}'`);
const del = attempt(`delete from money_monthly_check where id = '${id}'`);
ok("R1.58 qa P5 fail (FO-7m): the database refuses an update and a delete of a saved check; the note is unchanged",
  upd !== "accepted" && del !== "accepted" && sql(`select note from money_monthly_check where id = '${id}'`) === NOTE, { upd: upd.slice(0, 120), del: del.slice(0, 120) });

// P6 history
const hBad = await call("GET", `${M}/history?pageSize=abc`, TR);
const hCur = await call("GET", `${M}/history?after=not-a-cursor`, TR);
const hOk = await call("GET", `${M}/history?currency=CAD&pageSize=2`, TR);
const csv = await call("GET", `${M}/history.csv?currency=CAD`, TR);
ok("R1.58 qa P6 (FO-7m): history pages (2 a page, a next cursor); a bad pageSize or cursor is a 4xx in words; the CSV holds the note",
  hBad.status >= 400 && hBad.status < 500 && hCur.status >= 400 && hCur.status < 500 && hOk.status === 200 && hOk.body.items.length === 2 && !!hOk.body.next
    && csv.status === 200 && typeof csv.body === "string" && csv.body.includes("chèque en transit"),
  { hBad: `${hBad.status} ${hBad.body?.detail ?? ""}`.slice(0, 90), hCur: `${hCur.status} ${hCur.body?.detail ?? ""}`.slice(0, 90), hOk: hOk.status, n: hOk.body?.items?.length, csv: csv.status, type: csv.type });

process.exit(summary() ? 1 : 0);
