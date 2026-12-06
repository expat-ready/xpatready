// PF-4ps (b2) (R1.62; concept screens/R1.62/concept.md §6): the shapes of the client portal's merged answers, parsed at the
// edge so a changed answer fails loudly, never on a client's screen. The doors: the link check and activation (PF-4pw,
// PF-4pa part 1), the password sign-in (PF-4pa part 2), /me and sign-out (PF-4p part 1). No staff route is named here.
import { z } from "zod";

/** `GET /api/portal/invitations/:firmKey/:token`: the link is live. */
export const LinkCheck = z.object({ firm: z.object({ key: z.string(), name: z.string().nullable() }), expiresAt: z.string() });
export type LinkCheck = z.infer<typeof LinkCheck>;
/** Activation and sign-in both answer a client session. */
export const Session = z.object({ token: z.string().min(1), tokenType: z.literal("Bearer"), expiresIn: z.number().positive(), firmKey: z.string() });
export type Session = z.infer<typeof Session>;
/** `GET /api/portal/me`: the account, its firm and the person's own name. */
export const Me = z.object({ accountId: z.string(), email: z.string(), name: z.string().nullable(), firm: z.object({ key: z.string(), name: z.string().nullable() }) });
export type Me = z.infer<typeof Me>;

/** A refused answer: status, the server's code and sentence, and field words (422 `fields.password`). Status 0: no answer. */
export type Problem = { status: number; code?: string; detail?: string; fields?: Record<string, string> };
export function problemOf(data: unknown, status: number): Problem {
  const d = data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
  const fields = d.fields && typeof d.fields === "object" ? Object.fromEntries(Object.entries(d.fields as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string")) : undefined;
  return { status, code: typeof d.code === "string" ? d.code : undefined, detail: typeof d.detail === "string" ? d.detail : undefined, fields };
}
export const isProblem = (e: unknown): e is Problem => !!e && typeof e === "object" && typeof (e as Problem).status === "number";

/** The password rule the page checks before sending (BR-4: length only; the server decides the rest). */
export const PASSWORD_MIN = 12, PASSWORD_MAX = 256;

/** Session codes (BR-6), as the server sends them. A paused account or a portal the firm has switched off may come back,
 *  so the token is kept; every other code ends the session here. */
export const KEEPS_SESSION = new Set(["CLIENT_PAUSED", "FIRM_NOT_AVAILABLE"]);
/** Codes that draw a full-page notice in the server's words, with no way back but the firm. */
export const CLOSED_CODES = new Set(["CLIENT_REVOKED", "CLIENT_MERGED", "CLIENT_NOT_ACTIVE", "FIRM_CLOSED"]);
