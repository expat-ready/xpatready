// CP1-PORTAL-TODO (R1.62): a signed-in client's to-do as GET /api/portal/todos answers it (api/src/portal-todos.ts), its
// status words and its order. Pure: no store, no decorators.
import type { StillNeededItem } from "./still-needed.ts";

/** The words a to-do's status reads in (Sample copy; English only, AG-15-37). */
export const TODO_STATUS = { to_answer: "To answer", to_send: "To send", sent_back: "Sent back to you", to_pay: "To pay", to_sign: "To sign" } as const;
export type TodoStatus = keyof typeof TODO_STATUS;
/** `id` is `<caseId>~<Still needed item id>`; `dueOn` a day (YYYY-MM-DD) or null; `reason` the firm's, only when sent back. */
export type PortalTodo = {
  id: string; caseId: string; caseNumber: string; caseTitle: string; kind: StillNeededItem["kind"] | "payment" | "agreement"; title: string; person: string;
  dueOn: string | null; status: TodoStatus; statusWords: string; reason: string | null;
  /** CP1-PORTAL-Q: where the to-do is done in the portal. "questions": a "To answer" to-do opens its part of the case's
   *  family-link questionnaire (/portal/:firmKey/cases/:caseId/questions?todo=<id>); absent: the case's page. */
  door?: "questions" | "pay" | "sign";
  /** CP1-PORTAL-SIGN: a "To sign" to-do (kind "agreement", door "sign"; id `<caseId>~sign:<signature request id>`): one of
   *  the client's own open agreements. POST /api/portal/cases/:caseId/agreements/:requestId/link issues the portal's link
   *  and answers the sign page's path, with the portal's Home as its return. */
  /** CP1-PORTAL-PAY: a "To pay" to-do (kind "payment", door "pay"): its invoice's amount due in minor units and currency.
   *  POST /api/portal/todos/:id/pay issues the portal's pay link and answers the no-login pay page's path. */
  amountDueMinor?: number; currency?: "CAD" | "USD";
};
/** CP1-PORTAL-PAY: a payment to-do's item part of its id: `pay:<invoice id>`. */
export const PAY_ITEM = "pay:";
/** CP1-PORTAL-SIGN: an agreement to-do's item part of its id: `sign:<signature request id>`. */
export const SIGN_ITEM = "sign:";
export const TODO_SEP = "~";

/** Earliest due first, undated last; then case number; then the case list's own order (documents, then answers). */
export function todoOrder(a: PortalTodo, b: PortalTodo, listed: ReadonlyMap<string, number>): number {
  if (a.dueOn !== b.dueOn) return a.dueOn === null ? 1 : b.dueOn === null ? -1 : a.dueOn < b.dueOn ? -1 : 1;
  // Break F7: numbers compared as numbers ("C-2026-100000" after "C-2026-99999").
  if (a.caseNumber !== b.caseNumber) return a.caseNumber.localeCompare(b.caseNumber, "en", { numeric: true });
  return (listed.get(a.id) ?? 0) - (listed.get(b.id) ?? 0);
}
