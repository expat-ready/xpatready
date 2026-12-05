// FO-7s2 part 2 (concept screens/fo-7s-money/concept-pay-page.md; AG-6-14 r2-3, AG-6-17, AG-6-49 r1; P-567 (3)): what the
// client's public pay page reads and sends (FO-7c part 2a's `GET /api/public/pay/:token` and `POST …/session`), and its pure
// helpers. No imports from the app, so a test reads it in Node. The server decides the amount, the card offer and every
// refusal; the page never adds figures and has no amount field (full amount only).
import { z } from "zod";

export const PAY_PATH = "/money/pay";
/** The link's shape (FO-7c): `<firm id hex>.<43 base64url>`. Anything else is the one not-found without a call. */
export const PAY_TOKEN = /^[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/;

const Offline = z.object({ message: z.string(), details: z.string().nullable(), contact: z.string().nullable(), reference: z.string() });
export const PayAnswer = z.object({
  firm: z.object({ name: z.string() }),
  invoice: z.object({
    number: z.string(), currency: z.string(), dueDate: z.string().nullable(), statusWord: z.string(),
    lines: z.array(z.object({ description: z.string(), amountMinor: z.number().int(), taxMinor: z.number().int() })),
    totalMinor: z.number().int(), paidMinor: z.number().int(), dueMinor: z.number().int(),
  }),
  card: z.object({ offered: z.boolean() }),
  /** FO-7c part 2b: the processor's words for the last declined card on this invoice since its last payment (absent: none). */
  declined: z.string().optional(),
  offline: Offline.nullable(),
});
export type PayAnswer = z.infer<typeof PayAnswer>;
export const Session = z.object({ url: z.string().url() });
/** A 409 from `…/session` that carries the offline block (the account went down between the read and the click). */
export const CardNotOffered = z.object({ code: z.literal("CARD_NOT_OFFERED"), offline: Offline });

export const NOT_VALID = "This payment link is no longer valid. Please contact the firm that sent it for a new one.";
export const TRY_LATER = "Too many tries just now. Please wait a minute and try again.";
export const RECEIVED = "Payment received — your receipt is on its way";
export const CONFIRMING = "Your payment is being confirmed. This page does not need to stay open.";

/** "CAD 1,385.00": one amount in its own currency (the invoice screens' formatter, copied: this page has no staff imports). */
export function money(minor: number, currency: string): string {
  const sign = minor < 0 ? "−" : "", abs = Math.abs(minor);
  return `${sign}${currency} ${Math.trunc(abs / 100).toLocaleString("en-CA")}.${String(abs % 100).padStart(2, "0")}`;
}
export function day(d: string | null): string | null {
  if (!d) return null;
  const [y, m, dd] = d.split("-").map(Number);
  return `${dd} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
}
/** The one button's words: "Pay CAD 1,385.00 by card". */
export const payWords = (a: Pick<PayAnswer["invoice"], "dueMinor" | "currency">) => `Pay ${money(a.dueMinor, a.currency)} by card`;
/** Only Stripe's hosted page (https, a stripe.com host) is followed, or, on a lane copy, the copy's own fake pay page
 *  (FO-7c2b part 2: this page's own origin, `/api/public/fake-rail/pay/<session id>`). Anything else is not followed. */
export const FAKE_PAY = /^\/api\/public\/fake-rail\/pay\/cs_fake_[0-9A-Za-z]+$/;
export const safeCheckoutUrl = (u: string, origin: string) => {
  try { const h = new URL(u); return (h.protocol === "https:" && /(^|\.)stripe\.com$/.test(h.hostname) && !h.username && !h.password) || (h.origin === origin && FAKE_PAY.test(h.pathname) && !h.search); } catch { return false; }
};
export const DECLINED_LEAD = "Your last card payment was declined:";
/** The decline sentence, with the processor's words closed by a full stop when they have none (break m6). */
export const declinedWords = (w: string) => `${DECLINED_LEAD} ${w.trim()}${/[.!?]$/.test(w.trim()) ? "" : "."} Nothing was charged and the invoice is still unpaid. You can try again.`;
/** Break M1: `/done` says "received" only in the browser tab that went to the hosted page for this link in the last 2 hours
 *  (the processor returns there only after a payment). The mark holds the link's last 8 characters and a time, never the
 *  token (the workspace keeps no token either). */
const STARTED = "xr-pay-started", STARTED_MS = 2 * 3_600_000;
export const markStarted = (token: string, now = Date.now()) => { try { sessionStorage.setItem(STARTED, JSON.stringify({ tail: token.slice(-8), at: now })); } catch { /* not kept: /done stays neutral */ } };
export const clearStarted = () => { try { sessionStorage.removeItem(STARTED); } catch { /* nothing kept */ } };
export const startedHere = (token: string, now = Date.now()) => {
  try { const m = JSON.parse(sessionStorage.getItem(STARTED) ?? "null") as { tail?: unknown; at?: unknown } | null;
    return !!m && m.tail === token.slice(-8) && typeof m.at === "number" && now - m.at >= 0 && now - m.at < STARTED_MS; } catch { return false; }
};
export const NO_PAYMENT_HERE = "No card payment was started for this invoice from this page.";
/** The return page for a link that answers nothing: never "received" (break M1). */
export const LINK_CLOSED = "This payment link no longer shows an invoice.";
export const CLOSED_HELP = "If you have just paid by card, your receipt comes by email and you can close this page. Otherwise, please contact the firm that sent the link.";
/** Paid here, and the processor's event already closed the link (the usual case on return). */
export const RECEIVED_CLOSED = "The invoice is settled, so this link now closes. Your receipt comes by email; you can close this page.";
/** The refusal's words by status: one not-found for unknown, replaced and settled links (FO-7c). */
export function problemWords(status: number, detail: string | undefined): string {
  if (status === 404) return NOT_VALID;
  if (status === 429) return TRY_LATER;
  if (status === 409 && detail && detail.length < 300) return detail;
  return "This page could not be loaded. Please try again.";
}
