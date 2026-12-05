// FO-7m (R1.58; concept screens/fo-7s-money/concept-trust.md (h); AG-6-74): what Money → Monthly check reads, parsed at the
// edge, and its pure helpers. No imports from the app, so a test reads it in Node. The parts are the server's (the database
// computes them at the statement date and again at Save); the page only shows expected and the difference before Save, from
// those parts and the two typed figures, with the same sum the database stores (AG-6-74 rule 3).
import { z } from "zod";

export const MONTHLY_CHECK_HOME = "/money/monthly-check";
/** AG-6-74 §8. */
export const MONTHLY_CHECK_KEY = "agent/payment:record";
export const API = "/front-office/money/monthly-check";
export const CURRENCIES = ["CAD", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];
/** Sample words (FO-7m brief). */
export const NOTE_NEEDED = "Add a short note about the difference.";
/** The server's bound (Sample, CAD 20,000,000.00): every money amount is a 32-bit integer. */
export const MAX_CENTS = 2_000_000_000;

export const Parts = z.object({ currency: z.string(), statementDate: z.string(), asOf: z.string(), caseBalancesMinor: z.number().int(), waitingToMoveMinor: z.number().int(), feesNotCoveredMinor: z.number().int() });
export type Parts = z.infer<typeof Parts>;
export const Check = z.object({ id: z.string(), currency: z.string(), statementDate: z.string(), asOf: z.string(), bankBalanceMinor: z.number().int(), caseBalancesMinor: z.number().int(),
  waitingToMoveMinor: z.number().int(), feesNotCoveredMinor: z.number().int(), inTransitMinor: z.number().int(), expectedMinor: z.number().int(), differenceMinor: z.number().int(),
  note: z.string().nullable(), savedBy: z.string(), savedByName: z.string().nullable(), savedAt: z.string() });
export type Check = z.infer<typeof Check>;
/** `today`: the firm's day in its zone (the server's localDate; LR-138): the latest statement date is the day before it. */
export const History = z.object({ items: z.array(Check), next: z.string().nullable(), today: z.string() });

/** The parts in AG-6-74's order, each with its source in words (concept (h)). */
export const PART_ROWS = [
  { key: "caseBalancesMinor", label: "Case balances", sign: "+", source: (d: string) => `Total of every case's and pre-case trust balance on ${d}` },
  { key: "waitingToMoveMinor", label: "Waiting to move", sign: "+", source: () => "Open To move lines: trust → operating added, operating → trust taken away" },
  { key: "feesNotCoveredMinor", label: "Fees not yet covered", sign: "−", source: () => "Card costs on trust not yet covered from your own funds (none while card payments do not go into trust)" },
] as const;

/** Expected = case balances + waiting − fees − in transit; difference = typed − expected (AG-6-74 rule 3). */
export function figures(p: Pick<Parts, "caseBalancesMinor" | "waitingToMoveMinor" | "feesNotCoveredMinor">, bankMinor: number, inTransitMinor: number) {
  const expectedMinor = p.caseBalancesMinor + p.waitingToMoveMinor - p.feesNotCoveredMinor - inTransitMinor;
  return { expectedMinor, differenceMinor: bankMinor - expectedMinor };
}

/** A typed amount in cents: may be 0 or below zero when `signed` (a bank account can be overdrawn after a bounce). */
export function signedCentsOf(typed: string, signed = true): { cents: number } | { error: string } {
  const t = typed.trim().replace(/^[−–]/, "-");
  if (!t) return { error: "Enter an amount, for example 1,000.00." };
  const neg = t.startsWith("-"), body = neg ? t.slice(1).trim() : t;
  if (neg && !signed) return { error: "This amount cannot be below zero." };
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(body)) return { error: "Write the amount with a dot before the cents and no spaces, for example 1,000.50." };
  const [w, c = ""] = body.replace(/,/g, "").split(".");
  const cents = Number(w) * 100 + Number(c.padEnd(2, "0"));
  if (w.length > 9 || cents > MAX_CENTS) return { error: "That amount is too large: at most 20,000,000.00." };
  return { cents: neg ? -cents : cents };
}

/** The day before `today` (YYYY-MM-DD): the latest statement date, as a check needs a day that has ended. */
export function dayBefore(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);   // utc-day: calendar arithmetic on the firm's own day (today comes from the server in the firm's zone); UTC only so no local offset shifts it
}
/** The last day of the month before `today` (YYYY-MM-DD): the usual statement date. */
export function lastMonthEnd(today: string): string {
  const [y, m] = today.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 0));
  return d.toISOString().slice(0, 10);   // utc-day: calendar arithmetic on the firm's own day (today comes from the server in the firm's zone); UTC only so no local offset shifts it
}
