// IR-3 (investor-ready audit 7 Dec, section 5; Lead 44): the staff header names the firm by its name and logo and the person
// by their name: never the firm key (sample-firm, acme-1a2b3c4d) and never the prefix of an email (a new firm's Owner is
// stored as their email's prefix at sign-up). A name that is only one of those is not shown; the person's role is (Owner
// first), and a firm whose name is not known yet reads "Your firm". Pure rules: no imports from the app, so a test reads
// it in Node.
import { z } from "zod";
import { roleLabel } from "./staff/contract.ts";

/** GET /api/platform/branding/header: the firm's name, its logo's link (null: no logo) and its brand colour (UI-4a: always a
 *  #rrggbb, the firm's own or the brand primary; the header's monogram is drawn in it). */
export const HeaderFirm = z.object({ name: z.string(), logo: z.string().nullable(), colour: z.string().regex(/^#[0-9a-fA-F]{6}$/, "a colour as #rrggbb") });
export type HeaderFirm = z.infer<typeof HeaderFirm>;

export const NO_FIRM_NAME = "Your firm";
export const NO_PERSON_NAME = "Owner";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** The part of an email before its @ ("" when there is no @). */
const prefixOf = (email: string | undefined) => (email && email.includes("@") ? email.slice(0, email.lastIndexOf("@")) : "");

/** The firm's name for the header: the stored name; "Your firm" until it is known, or if it is only the key. */
export function firmWords(name: string | null | undefined, firmKey: string): string {
  const n = (name ?? "").trim();
  return !n || same(n, firmKey) ? NO_FIRM_NAME : n;
}

/** The person's name for the header: their display name, unless it is empty, an email, the email's prefix or the firm key;
 *  then their role's word (Owner when they hold it, else their first role), "Owner" when they have none. */
export function personWords(me: { displayName: string; email?: string; firmKey: string; roles: readonly string[] }): string {
  const n = me.displayName.trim(), prefix = prefixOf(me.email);
  const plain = !!n && !n.includes("@") && !(prefix && same(n, prefix)) && !same(n, me.firmKey);
  if (plain) return n;
  const role = me.roles.includes("OWNER") ? "OWNER" : me.roles[0];
  return role ? roleLabel(role) : NO_PERSON_NAME;
}

/** A logo link on this page's own address (the read answers an absolute link built from the server's public address). */
export function logoPath(link: string | null, origin: string): string | null {
  if (!link) return null;
  try { const u = new URL(link, origin); return u.pathname.startsWith("/api/public/firms/") ? `${u.pathname}${u.search}` : null; } catch { return null; }
}
