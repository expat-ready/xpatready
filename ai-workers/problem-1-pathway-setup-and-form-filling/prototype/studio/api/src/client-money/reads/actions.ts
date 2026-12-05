// FO-7q: the one actions table (brief: "a later money row (FO-7p, FO-7v) adds its line here, never a second copy").
// An action is offered only when its route is on main and the caller holds its key (AG-06 C5 keys as the brief lists
// them); the screens show exactly this list (FO-7s1: "actions only from allowedActions"). Not here until their routes
// exist: delete draft, payment plan, refund, write-off, reverse. FO-7s2 part 2: PAY_LINK, FO-7c part 2a's route
// (POST …/money/invoices/:id/pay-link, agent/payment:online), on an owing invoice, never on a deposit invoice (P-567 (3)). Pay from trust joined
// with FO-7s3b part 1b (FO-7t part 2's route, POST …/money/trust/applications, agent/invoice:issue, AG-6-68 §8).
import type { StatusWord } from "../../../../ports/client-money.ts";

export type Action = "EDIT" | "ISSUE" | "SEND" | "RECORD_PAYMENT" | "PAY_LINK" | "PAY_FROM_TRUST" | "CREDIT_NOTE" | "DOWNLOAD_PDF";
/** What an action is read from: the status word, the keys the caller holds now, and two facts (`creditableMinor` is what
 *  FO-7b's credit route would take now; invoices.ts computes it). */
export type ActionFacts = { status: StatusWord; keys: readonly string[]; startedByCaller: boolean; creditableMinor: number;
  /** FO-7s3b part 1b: what Pay from trust could take now from the Bill-to's own money on the invoice's case (money-out.ts's
   *  `trustAvailable`); 0 or absent while trust does not show. */
  trustAvailableMinor?: number;
  /** FO-7s3b part 3 (AG-6-68 r4): the most another payer holds for it on the invoice's case (a deliberate pick); 0 or absent otherwise. */
  trustOtherMinor?: number;
  /** FO-7s2 part 2: the invoice bills a retainer's "On signing" row (FO-7w1): card money goes only into operating, so no pay link. */
  deposit?: boolean };

const OWING: readonly StatusWord[] = ["Open", "Overdue", "Part paid"];
type Row = { action: Action; when: (f: ActionFacts) => boolean };
const has = (f: ActionFacts, k: string) => f.keys.includes(k);

/** Each line: the action, and when it is offered (status, key, facts). Order is the screen's order. */
export const ACTIONS: readonly Row[] = [
  // a draft: the route needs :create, and someone else's draft also :edit (FO-7b's addLine rule, AG-06 C5 "Edit a DRAFT invoice")
  { action: "EDIT", when: (f) => f.status === "Draft" && has(f, "agent/invoice:create") && (f.startedByCaller || has(f, "agent/invoice:edit")) },
  { action: "ISSUE", when: (f) => f.status === "Draft" && has(f, "agent/invoice:issue") },
  { action: "RECORD_PAYMENT", when: (f) => OWING.includes(f.status) && has(f, "agent/payment:record") },
  // FO-7s2 part 2 (AG-6-14 §8; P-567 (3)): "Copy pay link" for the full amount due; never on a deposit invoice (FO-7c refuses it too)
  { action: "PAY_LINK", when: (f) => OWING.includes(f.status) && has(f, "agent/payment:online") && f.deposit !== true },
  // FO-7s3b part 1b (AG-6-68 r1, r3; P-603): an owing invoice, the route's key, and the Bill-to holding money for it now;
  // part 3 (r4): or another payer holding money on its case, offered only as a deliberate pick inside the panel
  { action: "PAY_FROM_TRUST", when: (f) => OWING.includes(f.status) && has(f, "agent/invoice:issue") && ((f.trustAvailableMinor ?? 0) > 0 || (f.trustOtherMinor ?? 0) > 0) },
  { action: "SEND", when: (f) => OWING.includes(f.status) && has(f, "agent/invoice:issue") },
  // FO-7b's credit route: any issued invoice but a written-off one, while something is creditable (creditableMinor: not yet
  // credited or written off, less what was paid from trust, which FO-7b refuses as TRUST_PAID). Paid and Refunded included.
  { action: "CREDIT_NOTE", when: (f) => f.status !== "Draft" && f.status !== "Written off" && f.creditableMinor > 0 && has(f, "agent/invoice:void") },
  { action: "DOWNLOAD_PDF", when: (f) => f.status !== "Draft" && has(f, "agent/invoice:show") },
];

export const allowedActions = (f: ActionFacts): Action[] => ACTIONS.filter((r) => r.when(f)).map((r) => r.action);

// ------------------------------------------------------------------------------- on a payment (FO-7q part 2, #3036)
/** A payment's actions, for the routes FO-7b part 1c put on main: POST …/payments/:id/refunds (REFUND) and
 *  …/payments/:id/extra (KEEP_AS_CREDIT, REFUND_EXTRA: "Refund · Keep as credit"). */
export type PaymentAction = "REFUND" | "KEEP_AS_CREDIT" | "REFUND_EXTRA";
/** `refundableMinor` and `waitingMinor` are Refunds.standing's (invoices/refunds.ts): 0 for a trust payment or an
 *  uncleared cheque, by that file's own rules. */
export type PaymentActionFacts = { keys: readonly string[]; refundableMinor: number; waitingMinor: number };
const holds = (f: { keys: readonly string[] }, k: string) => f.keys.includes(k);

export const PAYMENT_ACTIONS: readonly { action: PaymentAction; when: (f: PaymentActionFacts) => boolean }[] = [
  // the refund route's key (AG-6-23 §8); something of the payment left to refund
  { action: "REFUND", when: (f) => f.refundableMinor > 0 && holds(f, "agent/refund:create") },
  // the choice route's key; Keep returns no money, so it needs no refund key
  { action: "KEEP_AS_CREDIT", when: (f) => f.waitingMinor > 0 && holds(f, "agent/payment:record") },
  // a Refund choice also needs the refund key (checked by the route's service)
  { action: "REFUND_EXTRA", when: (f) => f.waitingMinor > 0 && holds(f, "agent/payment:record") && holds(f, "agent/refund:create") },
];

export const paymentActions = (f: PaymentActionFacts): PaymentAction[] => PAYMENT_ACTIONS.filter((r) => r.when(f)).map((r) => r.action);
