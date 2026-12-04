// FO-7s3b part 2 (R1.58; concept screens/fo-7s-money/concept-trust.md "To move"; AG-6-73 r3, r5, r6; P-603, P-634 (2)):
// what the To move page reads and sends, parsed at the edge, and its pure helpers. No imports from the app, so a test reads
// it in Node. Every amount, cap and open figure is the server's (FO-7t part 3 reads money_to_move; the database's triggers
// keep every cap): the page adds no figure but the API's own totals, never across currencies.
// Routes: GET …/trust/to-move, POST …/trust/to-move/batches, POST …/trust/to-move/batches/:id/undo (agent/payment:record).
import { z } from "zod";

export const TO_MOVE_HOME = "/money/to-move";
/** The key of the list, "I moved these" and Undo (FO-7t part 3: the person who records money between the bank accounts). */
export const TO_MOVE_KEY = "agent/payment:record";
export const TO_MOVE_API = "/front-office/money/trust/to-move";

export const Direction = z.enum(["TRUST_TO_OPERATING", "OPERATING_TO_TRUST"]);
export type Direction = z.infer<typeof Direction>;
export const MoveLine = z.object({
  sourceEntryId: z.string(), kind: z.string(), direction: Direction, currency: z.string(), personId: z.string().nullable(), companyId: z.string().nullable(),
  caseId: z.string().nullable(), invoiceId: z.string().nullable(), openMinor: z.number().int(), sourceDate: z.string(), over25Days: z.boolean(),
});
export type MoveLine = z.infer<typeof MoveLine>;
export const MoveTotal = z.object({ currency: z.string(), direction: Direction, openMinor: z.number().int(), lines: z.number().int() });
export const ToMoveList = z.object({ lines: z.array(MoveLine), totals: z.array(MoveTotal) });
export type ToMoveList = z.infer<typeof ToMoveList>;
export const Recorded = z.object({ batchId: z.string(), currency: z.string(), direction: Direction, transferDate: z.string(), totalMinor: z.number().int() }).passthrough();
export type Recorded = z.infer<typeof Recorded>;

/** "Trust → operating" or "Operating → trust" (the concept's total words). */
export const directionWord = (d: Direction) => (d === "TRUST_TO_OPERATING" ? "Trust → operating" : "Operating → trust");

/** The line in words (concept-trust "To move"): "Move CAD 960.50 from trust to operating — INV-0002, Client B". `about` is the
 *  invoice number and client as the invoice read gives them, or null when this person cannot read the invoice. */
export function lineWords(l: Pick<MoveLine, "kind" | "direction" | "openMinor" | "currency">, money: (m: number, c: string) => string): string {
  const amount = money(l.openMinor, l.currency);
  if (l.kind === "WRONG_ACCOUNT") return l.direction === "TRUST_TO_OPERATING" ? `Move ${amount} from trust to operating: it reached trust by mistake` : `Move ${amount} to trust: it reached operating by mistake`;
  if (l.kind === "CARD_FEE_ON_TRUST") return `Move ${amount} to trust: a card fee taken from trust`;
  return l.direction === "TRUST_TO_OPERATING" ? `Move ${amount} from trust to operating` : `Move ${amount} back to trust`;
}

/** One line's key: an entry may be listed in both directions (money_to_move), so the entry id alone is not enough. */
export const lineKey = (l: Pick<MoveLine, "sourceEntryId" | "direction">) => `${l.sourceEntryId}:${l.direction}`;
/** The server's limit of lines in one batch (to-move.ts BatchIn). */
export const BATCH_MAX = 100;
type BatchLine = { sourceEntryId: string; amountMinor: number; key: string };
/** The ticked lines as batches: one per currency and direction (the server refuses two currencies in one batch), at most
 *  BATCH_MAX lines each ("All in CAD" over more lines makes several batches). */
export function batchesOf(lines: MoveLine[]): { currency: string; direction: Direction; lines: BatchLine[] }[] {
  const by = new Map<string, { currency: string; direction: Direction; lines: BatchLine[] }[]>();
  for (const l of lines) {
    const k = `${l.currency} ${l.direction}`, group = by.get(k) ?? [];
    let b = group[group.length - 1];
    if (!b || b.lines.length >= BATCH_MAX) { b = { currency: l.currency, direction: l.direction, lines: [] }; group.push(b); }
    b.lines.push({ sourceEntryId: l.sourceEntryId, amountMinor: l.openMinor, key: lineKey(l) }); by.set(k, group);
  }
  return [...by.values()].flat();
}

/** The question's heading from the server's own words (UNCLEARED covers a cheque not yet cleared and a reversal's shortfall). */
export const askHeading = (words: string) => (/cheque/i.test(words) ? "A cheque has not cleared yet" : "Check before you record");

/** The page's empty words (concept-trust "To move"). */
export const EMPTY_WORDS = "Nothing to move. Lines appear when trust pays an invoice or money reaches the wrong account.";
