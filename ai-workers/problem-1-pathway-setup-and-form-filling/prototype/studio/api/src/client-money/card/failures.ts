// FO-7c part 2b (R1.57; shape Q3, no migration): where a declined card's words are read back. Each decline is one audit
// line `payment.card_failed` on the invoice (card/payments.ts writes it); the pay answer and the staff invoice read show the
// newest one while no payment has landed on the invoice since. Its own file, so the invoice read imports no card code.
import type { Prisma, PrismaClient } from "@prisma/client";
import { firmScope } from "../../platform/firm-scope.ts";

/** The declined card's words when the processor gave none (Sample). */
export const DECLINED = "The card was declined.";

/** The last declined card on an invoice since its last payment (the pay answer and the staff invoice read), else null; never
 *  on an invoice with nothing due (an older page's decline arriving late, after a newer payment settled it: Copilot on #4722). */
export async function lastCardFailure(db: Prisma.TransactionClient | PrismaClient, firmId: string, invoiceId: string, dueMinor: number): Promise<{ words: string; code: string | null; at: string } | null> {
  if (!(dueMinor > 0)) return null;
  const f = firmScope(firmId).firmId, id = invoiceId.toLowerCase();
  const last = await db.auditEvent.findFirst({ where: firmScope(f, { action: "payment.card_failed", entity: "money_invoice", entityKey: id }), orderBy: { at: "desc" }, select: { at: true, detail: true } });
  if (!last) return null;
  const paid = await db.moneyPayment.findFirst({ where: firmScope(f, { invoiceId: id }), orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  if (paid && paid.createdAt >= last.at) return null;
  const d = (last.detail ?? {}) as { words?: unknown; code?: unknown };
  return { words: typeof d.words === "string" ? d.words : DECLINED, code: typeof d.code === "string" ? d.code : null, at: last.at.toISOString() };
}
