// FO-7s5 (R1.111; concept screens/fo-7s-money/concept-payments.md (j) "Send statement"; AG-6-28 rules 3, 8-10, §13; AG-6-41):
// what Send statement reads and sends, parsed at the edge, and its pure helpers. No imports from the app, so a test reads it in
// Node. FO-7r's routes: `GET …/money/parties/:kind/:id/statement` (the lines, paged), `…/statement.pdf` (the preview) and
// `POST …/statement/send` (agent/invoice:issue). The server decides every figure: each account's opening, lines, running
// balance and closing are the API's, one block per account and currency, never added across currencies.
import { z } from "zod";

/** Send statement's key (AG-6-28 §8): a person sends it; there is no schedule (§13). */
export const SEND_KEY = "agent/invoice:issue";
/** The fixed wording until the template library holds it (map row 45; FO-7r's samples/client-money-wording/statement.txt). */
export const WORDING = "Your statement";
/** Lines per page of the preview (FO-7r's page limit is 200). */
export const PAGE = 200;

const Cur = z.string();
export const Line = z.object({
  account: z.enum(["INVOICES", "TRUST"]), currency: Cur, at: z.string(), day: z.string(), kind: z.string(), reference: z.string().nullable(),
  amountMinor: z.number().int(), balanceAfterMinor: z.number().int(),
});
export type Line = z.infer<typeof Line>;
export const Account = z.object({ account: z.enum(["INVOICES", "TRUST"]), currency: Cur, openingMinor: z.number().int(), closingMinor: z.number().int(), lines: z.number().int() });
export type Account = z.infer<typeof Account>;
export const StatementPage = z.object({ trustShows: z.boolean(), accounts: z.array(Account), items: z.array(Line), next: z.string().nullable() });
export type StatementPage = z.infer<typeof StatementPage>;
export const Sent = z.object({ email: z.enum(["SENT", "HELD", "NOT_SENT"]), to: z.string(), lines: z.number().int() });
export type Sent = z.infer<typeof Sent>;

export type Period = { mode: "EVERYTHING" } | { mode: "DATES"; from: string; to: string };
/** The query of the statement's reads (the preview and its PDF): no dates for Everything. */
export function periodQuery(p: Period): Record<string, string> {
  return p.mode === "EVERYTHING" ? {} : { ...(p.from ? { from: p.from } : {}), ...(p.to ? { to: p.to } : {}) };
}
/** Send's body: the period named on purpose (FO-7r part 2: no body sends the whole history by accident). */
export function sendBody(p: Period): Record<string, string> {
  return p.mode === "EVERYTHING" ? { period: "EVERYTHING" } : { period: "DATES", ...periodQuery(p) };
}
/** A dated period needs a from or a to, and never a to before its from (checked here first, the API's rule too). */
export function periodProblem(p: Period): { field: "from" | "to"; words: string } | null {
  if (p.mode === "EVERYTHING") return null;
  if (!p.from && !p.to) return { field: "from", words: "Choose a from date, a to date or both." };
  if (p.from && p.to && p.to < p.from) return { field: "to", words: "The to date is before the from date." };
  return null;
}

/** Each account's title, as the PDF prints it (statement-document.ts). */
export const accountTitle = (a: Pick<Account, "account" | "currency">) => a.account === "INVOICES" ? `Invoices and payments (${a.currency})` : `Trust (${a.currency})`;
/** Each line in plain words, the PDF's own words (statement-document.ts WORDS); an unknown kind says "Entry", never a code. */
const WORDS: Record<string, string> = {
  INVOICE: "Invoice", PAYMENT: "Payment received", REFUND: "Refund to the client", PAID_FROM_TRUST: "Paid from the trust balance",
  PAID_FROM_TRUST_CORRECTED: "Trust payment corrected", RETURNED_FROM_TRUST: "Returned to the client from trust", CREDIT_APPLIED: "Credit used",
  CREDIT_APPLIED_REVERSED: "Credit use reversed", KEPT_AS_CREDIT: "Kept as credit", KEPT_AS_CREDIT_REVERSED: "Kept credit reversed", REFUND_FAILED: "Refund did not reach the client", CARD_DISPUTE: "Card payment disputed or taken back",
  CREDIT_NOTE: "Credit note", WRITE_OFF: "Written off",
  DEPOSIT: "Received into trust", WITHDRAWAL_TO_INVOICE: "Paid from trust to an invoice", REFUND_TO_CLIENT: "Refunded to the client from trust",
  CORRECTION: "Trust correction", MOVE_TO_CASE: "Moved between cases",
};
export const lineWords = (kind: string) => WORDS[kind] ?? "Entry";
/** The lines of one account and currency, in the API's order. */
export const linesOf = (items: Line[], a: Pick<Account, "account" | "currency">) => items.filter((l) => l.account === a.account && l.currency === a.currency);

/** The answer of Send in words (concept (j): "Statement sent to Client B"). */
export function sentWords(s: Sent, name: string): { tone: "ok" | "warn" | "danger"; title: string; words: string } {
  if (s.email === "SENT") return { tone: "ok", title: `Statement sent to ${name}`, words: `Emailed to ${s.to} with the statement attached as a PDF.` };
  if (s.email === "HELD") return { tone: "warn", title: "Statement waiting to go out", words: `It is recorded and goes to ${s.to} when your firm's daily email limit allows.` };
  return { tone: "danger", title: "The statement was not sent", words: "The email could not be sent and nothing was recorded. Try again later." };
}
