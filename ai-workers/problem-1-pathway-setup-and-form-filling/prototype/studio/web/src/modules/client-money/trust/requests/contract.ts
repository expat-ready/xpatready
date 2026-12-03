// FO-7s3a part 3 (R1.58; concept screens/fo-7s-money/concept-trust.md walk steps 3-4; AG-6-62, AG-6-63, AG-6-71 r4; P-567 (3)):
// what the trust request and trust deposit screens send and read, parsed at the edge. FO-7t part 1's routes on main:
// `POST …/trust/requests` (create and send in one step), `GET …/trust/requests/:id`, `POST …/trust/requests/:id/cancel`,
// `POST …/trust/deposits`. No imports from the app, so a test reads it in Node. The server decides every status and figure;
// a request is never a card or a pay link (BR-5), and a deposit never offers Card or Card terminal.
import { z } from "zod";
import { METHODS } from "../../payments/contract.ts";   // with its extension, so a check reads this file in Node (FO-7s3r)

export const REQUEST_KEY = "agent/payment:record";   // creating, cancelling and depositing (AG-6-62 §8)
export const REQUEST_READ_KEY = "agent/invoice:show";
export const CURRENCIES = ["CAD", "USD"] as const;
export const requestPath = (id: string) => `/money/trust/requests/${id}`;
/** Offline methods into trust: Record payment's list less Card terminal (P-567 (3): card money is operating only). */
export const DEPOSIT_METHODS = METHODS.filter((m) => m.code !== "CARD_TERMINAL");

/** FO-7t's answer to a new request: sent with its DR- number, or saved unsent while the trust details are empty (AG-6-71 r4). */
export const Created = z.object({ id: z.string(), number: z.string().nullable(), status: z.string(), email: z.string(), message: z.string().optional() });
export type Created = z.infer<typeof Created>;
export const RequestView = z.object({
  id: z.string(), number: z.string().nullable(), status: z.enum(["Waiting", "Prepared", "Sent", "Part paid", "Paid", "Cancelled"]), amountMinor: z.number().int(), currency: z.string(),
  paidMinor: z.number().int(), purpose: z.string(), personId: z.string().nullable(), companyId: z.string().nullable(), caseId: z.string().nullable(), extraNote: z.string().optional(),
  estimatedTaxMinor: z.number().int().nullable().optional(), totalMinor: z.number().int().optional(), retainerVersionId: z.string().nullable().optional(),   // FO-7s3r part 2: a prepared deposit request's (#3681)
}).passthrough();
export type RequestView = z.infer<typeof RequestView>;
/** FO-7s3r part 1: `GET …/trust/requests?party=person:<id>|company:<id>&case=&status=&pageSize=&after=`, newest first, at
 *  most 50 a page; total due is the amount plus the estimated tax (Lead 3 on #3681), the server's figure. */
export const REQUEST_STATUSES = ["Waiting", "Prepared", "Sent", "Part paid", "Paid", "Cancelled"] as const;
export const RequestListItem = z.object({
  id: z.string(), number: z.string().nullable(), status: z.enum(REQUEST_STATUSES), amountMinor: z.number().int(), currency: z.string(), estimatedTaxMinor: z.number().int().nullable(),
  totalMinor: z.number().int(), paidMinor: z.number().int(), purpose: z.string(), retainerVersionId: z.string().nullable(), caseId: z.string().nullable(), createdAt: z.string(),
});
export type RequestListItem = z.infer<typeof RequestListItem>;
export const RequestList = z.object({ items: z.array(RequestListItem), pageSize: z.number().int(), next: z.string().nullable() });
export type RequestList = z.infer<typeof RequestList>;
export const requestListPath = (party: { kind: "person" | "company"; id: string }, after?: string | null) =>
  `/front-office/money/trust/requests?party=${party.kind}:${encodeURIComponent(party.id)}${after ? `&after=${encodeURIComponent(after)}` : ""}`;
/** FO-7s3r part 2: what Send, Edit amount and Don't send need of a PREPARED request (list item or request read). */
export type PreparedRequest = { id: string; amountMinor: number; estimatedTaxMinor?: number | null; currency: string };
/** The status as a row reads it; a Prepared deposit request waits for a person (R1.60 R6, Ask me first). */
export const statusWords = (s: RequestListItem["status"]) => (s === "Prepared" ? "Prepared, waiting for you" : s);
/** Getting paid, where the trust payment details are kept (concept-settings.md; FO-7s1 part 3 builds the page). */
export const GETTING_PAID_PATH = "/money/settings/getting-paid";
export const Deposited = z.object({ paymentId: z.string(), entryId: z.string(), receiptNumber: z.string(), cleared: z.boolean(), receiptEmail: z.enum(["SENT", "NO_ADDRESS", "NOT_SENT"]) });
export type Deposited = z.infer<typeof Deposited>;

/** Record trust deposit is offered on a request that was sent and still waits for money (break m2, n2): never unsent
 *  (Waiting, Prepared: the API refuses it), cancelled, or already Paid (more money goes on the client's page, before a case). */
export const takesMoney = (r: Pick<RequestView, "status">) => r.status === "Sent" || r.status === "Part paid";
/** Cancel is offered while nothing has been paid on it; a paid request is settled, not cancelled. */
export const mayCancel = (r: Pick<RequestView, "status" | "paidMinor">) => r.status !== "Cancelled" && r.paidMinor === 0;
export const emailWords = (e: string, party: string) =>
  e === "SENT" ? `Emailed to ${party} with your trust account's details` : e === "NO_ADDRESS" ? `No email address on file for ${party}: it was not emailed` : e === "HELD" ? "Not sent yet" : "The email could not be sent now";
export const newDepositKey = () => `trust-dep-${crypto.randomUUID()}`;
export const partyPath = (r: Pick<RequestView, "personId" | "companyId">) => (r.personId ? `/money/parties/person/${r.personId}` : r.companyId ? `/money/parties/company/${r.companyId}` : null);
