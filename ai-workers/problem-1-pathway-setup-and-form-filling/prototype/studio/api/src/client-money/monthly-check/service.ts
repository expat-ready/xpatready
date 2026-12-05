// FO-7m (R1.58; BACKLOG row FO-7m; AG-6-74; P-600, P-603, P-900; Code SOR/2022-128 s. 32 as FO-7t cites it, whether it
// requires a monthly reconciliation: Unconfirmed: no counsel): the monthly trust check, per currency.
//   (1) A person types the bank's trust balance and the statement date.
//   (2) We show, at that date: case and pre-case trust balances, waiting to move (open To move items; trust → operating
//       added, operating → trust subtracted), fees not yet covered, and in transit (typed: no card into trust, P-567).
//   (3) Expected = balances + waiting − fees − in transit. Difference = typed − expected.
//   (4) A non-zero difference needs a note; nothing is ever blocked (AG-6 Rule 7).
//   (5) The history is readable and exported (a CSV of the saved checks).
// * The parts are the database's (money_monthly_parts, migration 20261205060800_shared__fo7m_monthly_check): the read and
//   the save use the one function, and the save trigger replaces anything sent for a computed part, so the screen, the
//   route and the history can never disagree. "At that date" (Lead 61's ruling 7): entries count when created before the
//   end of the statement date in the firm's zone (platform.time_zone); that cut-off is stored with the check (as_of).
// * Who: agent/payment:record (AG-6-74 §8), firm-wide: the bank figure is the firm's, so the parts are firm totals (no
//   client is named here). The firm is the session's (PF-12's walls); another firm's check is never read.
// * Trust off (AG-6-59 rules 5-6): every route answers 404 unless trust shows (trustShows: YES, or NO with money held or
//   To move not empty).
// * One audit line per save, in its transaction ("check saved", AG-6-74 §9), fail-closed.
import { HttpException } from "@nestjs/common";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import { MoneyCurrency } from "../../../../ports/client-money.ts";
import { localDate } from "../../platform/calendar/working-days.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { parseInput } from "../../platform/http/input.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { firmZone } from "../invoices/facts.ts";
import { notFound } from "../invoices/drafts.ts";
import { bad, cursorOf, cursorText, Day, pageSizeOf, Stamp, trustShows } from "../reads/common.ts";
import { cell } from "../reports/exports.ts";

type Tx = Prisma.TransactionClient;
/** Sample words (FO-7m brief): what Save answers when a difference has no note. */
export const NOTE_NEEDED = "Add a short note about the difference.";
const BOM = String.fromCharCode(0xfeff);   // a spreadsheet reads accented names right (as FO-7r's exports)
/** Sample: CAD 20,000,000.00. Every money_* amount is a 32-bit integer (FO-7a); a typed figure stays inside it, and a sum the
 *  database cannot hold (above 21,474,836.47) is a 422 in words (break M1), never a 500. */
export const MAX_MINOR = 2_000_000_000;
const TOO_LARGE = "These figures are too large to check here: each amount and the expected balance must be below 21,474,836.47. Nothing was saved.";
const Minor = z.number().int().min(-MAX_MINOR).max(MAX_MINOR);
const PartsQuery = z.strictObject({ currency: MoneyCurrency, statementDate: Day });
const SaveIn = z.strictObject({ currency: MoneyCurrency, statementDate: Day, bankBalanceMinor: Minor, inTransitMinor: Minor.min(0).optional(), note: z.string().max(500).refine((t) => !t.includes(String.fromCharCode(0)), "The note cannot hold a hidden (null) character.").optional() });
const HistoryQuery = z.strictObject({ currency: MoneyCurrency.optional(), pageSize: z.string().optional(), after: z.string().optional() });
const Cursor = z.strictObject({ d: Day, t: Stamp, id: z.string().uuid() });

export const MonthlyParts = z.strictObject({ currency: MoneyCurrency, statementDate: z.string(), asOf: z.string(), caseBalancesMinor: z.number().int(),
  waitingToMoveMinor: z.number().int(), feesNotCoveredMinor: z.number().int() });
export const MonthlyCheckView = z.strictObject({ id: z.string(), currency: MoneyCurrency, statementDate: z.string(), asOf: z.string(), bankBalanceMinor: z.number().int(),
  caseBalancesMinor: z.number().int(), waitingToMoveMinor: z.number().int(), feesNotCoveredMinor: z.number().int(), inTransitMinor: z.number().int(),
  expectedMinor: z.number().int(), differenceMinor: z.number().int(), note: z.string().nullable(), savedBy: z.string(), savedByName: z.string().nullable(), savedAt: z.string() });
export type MonthlyCheckView = z.infer<typeof MonthlyCheckView>;
type Row = { id: string; currency: "CAD" | "USD"; statementDate: string; asOf: Date; bank: number; cases: number; waiting: number; fees: number; transit: number; expected: number; difference: number; note: string | null; savedBy: string; savedByName: string | null; savedAt: Date; k: string };
const COLS = Prisma.sql`c.id::text as id, c.currency::text as currency, to_char(c.statement_date, 'YYYY-MM-DD') as "statementDate", c.as_of as "asOf",
  c.bank_balance_minor as bank, c.case_balances_minor as cases, c.waiting_to_move_minor as waiting, c.fees_not_covered_minor as fees, c.in_transit_minor as transit,
  c.expected_minor as expected, c.difference_minor as difference, c.note, c.saved_by as "savedBy", c.saved_at as "savedAt",
  (select coalesce(nullif(trim(s.display_name), ''), nullif(trim(concat_ws(' ', s.given_names, s.family_name)), '')) from platform_staff s
    where s.firm_id = c.firm_id and 'staff:' || s.id::text = c.saved_by) as "savedByName", to_char(c.saved_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') as k`;
const view = (r: Row): MonthlyCheckView => MonthlyCheckView.parse({ id: r.id, currency: r.currency, statementDate: r.statementDate, asOf: r.asOf.toISOString(), bankBalanceMinor: r.bank,
  caseBalancesMinor: r.cases, waitingToMoveMinor: r.waiting, feesNotCoveredMinor: r.fees, inTransitMinor: r.transit, expectedMinor: r.expected, differenceMinor: r.difference,
  note: r.note, savedBy: r.savedBy, savedByName: r.savedByName, savedAt: r.savedAt.toISOString() });
/** Minor units as a plain signed decimal (−1234.50), never a float. */
export const decimal = (n: number) => `${n < 0 ? "-" : ""}${Math.floor(Math.abs(n) / 100)}.${String(Math.abs(n) % 100).padStart(2, "0")}`;
export const CSV_HEADER = ["statement_date", "currency", "bank_balance", "case_balances", "waiting_to_move", "fees_not_covered", "in_transit", "expected", "difference", "note", "saved_by", "saved_by_name", "saved_at", "counted_before"] as const;

export class MonthlyChecks {
  constructor(private readonly db: PrismaClient, private readonly audit: AuditPort<Tx>, private readonly clock: ClockPort) {}

  /** GET /api/front-office/money/monthly-check/parts?currency=&statementDate= → the computed parts at that date (no write). */
  async parts(ctx: StaffContext, query: unknown) {
    const q = parseInput(PartsQuery, query), f = firmScope(ctx.firmId).firmId;
    return this.inTrust(f, async (tx) => {
      const asOf = await this.cutOff(tx, f, q.statementDate);
      const [p] = await tx.$queryRaw<{ cases: bigint; waiting: bigint; fees: bigint }[]>`select case_balances_minor as cases, waiting_to_move_minor as waiting, fees_not_covered_minor as fees
        from money_monthly_parts(${f}::uuid, ${q.currency}::"MoneyCurrency", ${q.statementDate}::date, ${asOf}::timestamptz)`;
      return MonthlyParts.parse({ currency: q.currency, statementDate: q.statementDate, asOf: asOf.toISOString(), caseBalancesMinor: Number(p.cases), waitingToMoveMinor: Number(p.waiting), feesNotCoveredMinor: Number(p.fees) });
    });
  }

  /** POST /api/front-office/money/monthly-check { currency, statementDate, bankBalanceMinor, inTransitMinor?, note? } → 201 the saved check. */
  async save(ctx: StaffContext, body: unknown): Promise<MonthlyCheckView> {
    const b = parseInput(SaveIn, body), f = firmScope(ctx.firmId).firmId, by = `staff:${ctx.staffId}`, note = b.note?.trim() ? b.note.trim() : null;
    return this.inTrust(f, async (tx) => {
      const asOf = await this.cutOff(tx, f, b.statementDate);
      if (note) {
        const [t] = await tx.$queryRaw<{ ok: boolean }[]>`select money_text_ok(${note}, 500) as ok`;
        if (!t.ok) bad("note", "The note needs a visible letter, number or punctuation, with no hidden or direction-changing characters. Nothing was saved.");
      }
      // The parts are the database's: the trigger computes them, expected and the difference, and refuses a difference with no note.
      const [p] = await tx.$queryRaw<{ cases: bigint; waiting: bigint; fees: bigint }[]>`select case_balances_minor as cases, waiting_to_move_minor as waiting, fees_not_covered_minor as fees
        from money_monthly_parts(${f}::uuid, ${b.currency}::"MoneyCurrency", ${b.statementDate}::date, ${asOf}::timestamptz)`;
      const difference = b.bankBalanceMinor - (Number(p.cases) + Number(p.waiting) - Number(p.fees) - (b.inTransitMinor ?? 0));
      if (difference !== 0 && !note) problem(422, "Check the details", `${NOTE_NEEDED} The bank figure differs from the expected balance by ${b.currency} ${decimal(difference)}. Nothing was saved.`, { code: "NOTE_NEEDED", fields: { note: NOTE_NEEDED }, differenceMinor: difference });
      const [row] = await tx.$queryRaw<Row[]>`insert into money_monthly_check as c (firm_id, currency, statement_date, as_of, bank_balance_minor, in_transit_minor, note, saved_by)
        values (${f}::uuid, ${b.currency}::"MoneyCurrency", ${b.statementDate}::date, ${asOf}::timestamptz, ${b.bankBalanceMinor}, ${b.inTransitMinor ?? 0}, ${note}, ${by}) returning ${COLS}`;
      const v = view(row);
      await this.audit.record(tx, { firmId: f, actor: by, action: "money_monthly_check.saved", entity: "money_monthly_check", entityKey: v.id,
        summary: `Monthly trust check saved: ${v.currency} ${v.statementDate}, bank ${decimal(v.bankBalanceMinor)}, expected ${decimal(v.expectedMinor)}, difference ${decimal(v.differenceMinor)}.`,
        detail: { currency: v.currency, statementDate: v.statementDate, asOf: v.asOf, bankBalanceMinor: v.bankBalanceMinor, caseBalancesMinor: v.caseBalancesMinor, waitingToMoveMinor: v.waitingToMoveMinor,
          feesNotCoveredMinor: v.feesNotCoveredMinor, inTransitMinor: v.inTransitMinor, expectedMinor: v.expectedMinor, differenceMinor: v.differenceMinor, noted: v.note !== null },
        before: null, after: { currency: v.currency, statementDate: v.statementDate, bankBalanceMinor: v.bankBalanceMinor, inTransitMinor: v.inTransitMinor, expectedMinor: v.expectedMinor, differenceMinor: v.differenceMinor, note: v.note } });   // R1.8 (QA-594): the check as saved (insert-only: no before)
      return v;
    });
  }

  /** GET /api/front-office/money/monthly-check/history?currency=&pageSize=&after= → saved checks, newest statement date first (50, at most 200), and the firm's today. */
  async history(ctx: StaffContext, query: unknown) {
    const q = parseInput(HistoryQuery, query), f = firmScope(ctx.firmId).firmId, size = pageSizeOf(q.pageSize), after = cursorOf(q.after, Cursor);
    return this.inTrust(f, async (tx) => {
      const rows = await tx.$queryRaw<Row[]>`select ${COLS} from money_monthly_check c where c.firm_id = ${f}::uuid
        ${q.currency ? Prisma.sql`and c.currency = ${q.currency}::"MoneyCurrency"` : Prisma.empty}
        ${after ? Prisma.sql`and (c.statement_date, c.saved_at, c.id) < (${after.d}::date, ${after.t}::timestamp at time zone 'UTC', ${after.id}::uuid)` : Prisma.empty}
        order by c.statement_date desc, c.saved_at desc, c.id desc limit ${size + 1}`;
      const page = rows.slice(0, size), last = page.at(-1), today = localDate(await firmZone(tx, f), this.clock.now());
      // today: the firm's day in its zone, so the screen offers the same latest statement date the server accepts (LR-138).
      return { items: page.map(view), next: rows.length > size && last ? cursorText({ d: last.statementDate, t: last.k, id: last.id }) : null, today };
    });
  }

  /** GET /api/front-office/money/monthly-check/history.csv?currency= → every saved check as CSV (amounts plain decimals, formula-safe cells). */
  async csv(ctx: StaffContext, query: unknown): Promise<{ name: string; text: string }> {
    const q = parseInput(z.strictObject({ currency: MoneyCurrency.optional() }), query), f = firmScope(ctx.firmId).firmId;
    return this.inTrust(f, async (tx) => {
      const rows = await tx.$queryRaw<Row[]>`select ${COLS} from money_monthly_check c where c.firm_id = ${f}::uuid
        ${q.currency ? Prisma.sql`and c.currency = ${q.currency}::"MoneyCurrency"` : Prisma.empty} order by c.currency, c.statement_date, c.saved_at, c.id`;
      const lines = [CSV_HEADER.join(","), ...rows.map(view).map((v) => [v.statementDate, v.currency, decimal(v.bankBalanceMinor), decimal(v.caseBalancesMinor), decimal(v.waitingToMoveMinor),
        decimal(v.feesNotCoveredMinor), decimal(v.inTransitMinor), decimal(v.expectedMinor), decimal(v.differenceMinor), cell(v.note), cell(v.savedBy), cell(v.savedByName), v.savedAt, v.asOf].join(","))];
      return { name: `monthly-trust-checks${q.currency ? `-${q.currency.toLowerCase()}` : ""}.csv`, text: `${BOM}${lines.join("\r\n")}\r\n` };
    });
  }

  /** The end of the statement date in the firm's zone; the date must have ended in that zone (before the firm's today), so the
   *  stored cut-off is true and no entry of that day is still to come (break m5). */
  private async cutOff(tx: Tx, f: string, day: string): Promise<Date> {
    const zone = await firmZone(tx, f);
    if (day >= localDate(zone, this.clock.now())) bad("statementDate", "Choose a statement date before today: the day must have ended, so every entry of it is counted.");
    const [r] = await tx.$queryRaw<{ a: Date }[]>`select money_monthly_as_of(${day}::date, ${zone}) as a`;
    return r.a;
  }

  /** One transaction; 404 while trust does not show; a rule the database refused in its own words is a 409, never a 500. */
  private async inTrust<T>(f: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.db.$transaction(async (tx) => {
        if (!(await trustShows(tx, f))) notFound("monthly check");
        return fn(tx);
      });
    } catch (e) {
      if (e instanceof HttpException) throw e;
      if (/out of range for type integer|integer out of range/.test(e instanceof Error ? e.message : "")) problem(422, "Check the details", TOO_LARGE, { code: "TOO_LARGE" });
      const said = /money_monthly_check: ([^\n]{1,300})/.exec(e instanceof Error ? e.message : "");
      return said ? problem(409, "Not possible now", `The money rules refused this: ${said[1].replace(/\s*\(.*$/, "")}. Nothing was saved.`, { code: "MONEY_RULE" }) : Promise.reject(e);
    }
  }
}
