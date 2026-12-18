// FO-6cs (concept product/screens/fo-6cs-client-signing/concept.md §6): the client's signing page talks to FO-6's public
// door (api/src/front-office/signing/door.controller.ts) and nothing else. Answers are parsed at the edge, so a changed
// answer fails loudly, never on a client's screen. Calls are same-origin with the browser's cookies: the door's signing
// session is an http-only cookie on the link's own path (door.ts), so no token or code is ever kept in page storage.
// Every sentence a refusal shows is the door's own (`detail` or `message`), never copied here (BR-6, BR-7).
import { z } from "zod";

/** IR-7 (BR-7 to BR-9): the token's firm's brand on every state answer: colours, tagline and image links, never an id. */
export const Brand = z.object({
  colour: z.string().regex(/^#[0-9a-f]{6}$/i), accentColour: z.string().nullable(), tagline: z.string().nullable(),
  logo: z.string().nullable(), favicon: z.string().nullable(), banner: z.string().nullable(),
});
export type Brand = z.infer<typeof Brand>;
/** IR-7 (BR-1 to BR-6): what a waiting retainer link was sent with, held with the sent version; the licence number only
 *  once this browser holds a live door session. Null for a consultation or other document. */
export const Summary = z.object({
  sentAt: z.string().datetime(), expiresAt: z.string().datetime(),
  representative: z.object({ name: z.string(), licensingBody: z.string().nullable(), licenceNumber: z.string().nullable() }).nullable(),
  fees: z.object({ rows: z.array(z.object({ label: z.string(), amount: z.string().nullable(), when: z.string().nullable(), dueOn: z.string().nullable() })), total: z.string().nullable() }),
});
export type Summary = z.infer<typeof Summary>;
export const Waiting = z.object({
  state: z.literal("WAITING"), message: z.string(), firm: z.string(), document: z.string(),
  /** QA-1431: the agreement's own name (an uploaded document's title, "Retainer agreement"); null for a consultation. */ title: z.string().nullable().optional(),
  version: z.number(),
  codeRequired: z.boolean(), consentText: z.string(), consentTextVersion: z.string(), brand: Brand, summary: Summary.nullable(),
});
export type Waiting = z.infer<typeof Waiting>;
/** QA-1431: the page and its tab name the agreement as the portal's to-do did ("Sign Engagement agreement"), else its kind. */
export const signTitle = (w: Pick<Waiting, "title" | "document">) => (w.title ? `Sign ${w.title}` : `Sign your ${w.document}`);
export const Ended = z.object({ state: z.enum(["UPDATED", "WITHDRAWN", "DECLINED", "SIGNED", "EXPIRED", "REPLACED"]), message: z.string(), firm: z.string(), brand: Brand });
export type Ended = z.infer<typeof Ended>;
/** FO-6j: a signed link with the client's invoice to pay (the door's sentence names the number and the amount). */
export const ToPay = z.object({ state: z.literal("TO_PAY"), message: z.string(), firm: z.string(), brand: Brand,
  invoice: z.object({ number: z.string(), currency: z.enum(["CAD", "USD"]), amountDueMinor: z.number().int(), amountDue: z.string() }),
  /** Whether the card is offered now; when not, the firm's offline details or contact line (AG-6-49), shown without Pay. */
  card: z.object({ offered: z.boolean() }),
  offline: z.object({ message: z.string(), details: z.string().nullable(), contact: z.string().nullable(), reference: z.string() }).nullable() });
export type ToPay = z.infer<typeof ToPay>;
/** FO-6j: signed and paid: the link has been used (nothing to press). */
export const Used = z.object({ state: z.literal("USED"), message: z.string(), firm: z.string(), brand: Brand });
export const State = z.discriminatedUnion("state", [Waiting, ToPay, Used, Ended]);
export type State = z.infer<typeof State>;
export const CodeSent = z.object({ sent: z.literal(true) }).passthrough();
export const Verified = z.object({ verified: z.literal(true) }).passthrough();
export const Consented = z.object({ consented: z.literal(true) }).passthrough();
/** The frame's address, only http(s) (challenge m6: it goes into an iframe src and a link href). */
export const Session = z.object({ url: z.string().refine((u) => /^https?:\/\//i.test(u), "not a web address"), expiresAt: z.string() });
/** FO-6j: the door's `/pay` answer: FO-7c part 2a's pay link and its public door (same origin). */
export const PayLink = z.object({ payLink: z.string(), payDoor: z.string().refine((p) => /^\/api\/public\/pay\/[A-Za-z0-9._-]+$/.test(p), "not the pay door"), number: z.string() });
/** FO-7c part 2a's hosted payment page (the processor's, or the fake's), only http(s). */
export const Hosted = z.object({ url: z.string().refine((u) => /^https?:\/\//i.test(u), "not a web address") });
/** FO-7c part 2a's answer when the card is not offered: the firm's offline details or its contact line (AG-6-49). */
export type Offline = { message: string; details: string | null; contact: string | null; reference: string };

/** FO-6j: one POST to FO-7c part 2a's pay door (`payDoor` from the signing door's `/pay`), same origin, JSON. */
export async function payDoor<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer", headers: { accept: "application/json", "content-type": "application/json" }, body: "{}" });
  } catch { throw { status: 0, fields: {} } satisfies Problem; }
  const text = await res.text();
  let data: unknown; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) { const p = problemOf(data, res.status); const o = (data as { offline?: Offline } | null)?.offline; throw o ? { ...p, offline: o } : p; }
  return schema.parse(data);
}

export const Declined = z.object({ state: z.literal("DECLINED"), message: z.string(), firm: z.string() }).passthrough();

/** A refused answer: its status, the door's code, its sentence, and (409 on an ended link) the ended state and firm. */
export type Problem = { status: number; code?: string; detail?: string; state?: string; firm?: string; fields: Record<string, string>; offline?: Offline };
export function problemOf(data: unknown, status: number): Problem {
  const d = data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
  const fields: Record<string, string> = {};
  // PF-28's field errors: { fields: { reason: "…" } } or issues ["reason: …"]; either is read, both are optional.
  if (d.fields && typeof d.fields === "object") for (const [k, v] of Object.entries(d.fields as Record<string, unknown>)) if (typeof v === "string") fields[k] = v;
  if (Array.isArray(d.issues)) for (const i of d.issues) if (typeof i === "string" && i.includes(":")) { const [k, ...rest] = i.split(":"); fields[k.trim()] ??= rest.join(":").trim(); }
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  return { status, code: str(d.code), detail: str(d.detail), state: str(d.state), firm: str(d.firm), fields };
}
export const isProblem = (e: unknown): e is Problem => !!e && typeof e === "object" && typeof (e as Problem).status === "number" && typeof (e as Problem).fields === "object";

/** How far the server's clock is ahead of this browser's, from the last answer's Date header (break round 2 M2: a phone's
 *  clock can be minutes off, and the frame's link expiry is the server's time). 0 until an answer came. */
let serverSkewMs = 0;
/** Milliseconds until a server time, read on the server's clock. */
export const untilServer = (iso: string) => Date.parse(iso) - (Date.now() + serverSkewMs);

/** One call to the door for this link. `rest` is "", "/code", "/code/verify", "/consent", "/session", "/decline" or "/pay". */
export async function door<T>(token: string, rest: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/public/sign/${encodeURIComponent(token)}${rest}`, {
      method: body === undefined ? "GET" : "POST", credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer",
      headers: { accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch { throw { status: 0, fields: {} } satisfies Problem; }   // no answer (network lost)
  const served = Date.parse(res.headers.get("date") ?? "");
  if (Number.isFinite(served)) serverSkewMs = served - Date.now();
  const text = await res.text();
  let data: unknown; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw problemOf(data, res.status);
  return schema.parse(data);
}

/** The door's longest reason, counted as it counts (decline.ts: characters of the cleaned text). */
export const REASON_MAX = 500;
export const reasonCount = (s: string) => [...s.trim()].length;
/** The page's own words when the door gave none: the one not-found (the door's own sentence, rule 3) and a lost network. */
export const NOT_WORK = "This link does not work.";
export const NO_ANSWER = "This page could not be loaded. Please try again.";
/** QA-1112 (EXPERIENCE §2.10, BIC-13, BIC-18): a link that ends the page says what may have happened and what to do next,
 *  never a dead end. The page's own words (Sample), under the door's sentence. Not found names no firm (BR-7), so its way
 *  forward is the email the client came from. */
export const NOT_WORK_WHY = "The link may be mistyped or cut short, or a newer email may have replaced it.";
export const NOT_WORK_NEXT = "Open the most recent email that sent you this link and use the link in it. If that link does not work either, reply to that email and ask for a new link.";
/** The next step under an ended link's sentence, or null when the door's sentence already says what to do (updated,
 *  declined, replaced: "use the latest email", "reply if that was a mistake"; withdrawn keeps the footer's reply line).
 *  EXPIRED comes with two door sentences, "Ask <firm> to send the agreement again." (not signed) and "Ask <firm> how to
 *  pay." (signed, something due; break M1), so its step says only how to ask. USED and SIGNED: the door's sentence (and
 *  NOTHING_TO_PAY's "There is nothing to pay on this link.") already says it is done (review nit 2), so only whom to ask. */
export function nextStep(state: string, firm: string): string | null {
  switch (state.toUpperCase()) {
    case "EXPIRED": return `To ask, reply to ${firm}'s email.`;
    case "USED": case "SIGNED": return `If something looks wrong, reply to ${firm}'s email.`;
    default: return null;
  }
}
/** A step that got no answer (review I3): said on the field, with what was typed kept. */
export const LOST = "No answer came back. Check your connection and try again.";

/** CP1-PORTAL-SIGN: the return address a portal link carries (`?back=`), only when it is a portal path: /portal/<firm key>,
 *  optionally one of its cases. Anything else (an outside address, a scheme, `//`, `..`, a query) is ignored (null). */
export function portalBack(raw: string | null): string | null {
  if (!raw) return null;
  return /^\/portal\/[a-z0-9][a-z0-9-]{0,62}(?:\/cases\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?$/.test(raw) ? raw : null;
}
