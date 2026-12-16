// PF-5t part 2: the shapes of PF-5t part 1's three routes (api/src/platform/terms/routes.ts) and their words. The texts
// and versions are Sample. Unconfirmed: no counsel.
import { z } from "zod";

export const TermsVersion = z.object({ id: z.string(), kind: z.string(), version: z.string(), url: z.string(), publishedAt: z.string() });
export type TermsVersion = z.infer<typeof TermsVersion>;
/** GET /api/platform/me/terms and POST /api/platform/me/terms/accept. */
export const MyTerms = z.object({ pending: z.array(TermsVersion), note: z.string() }).passthrough();
export type MyTerms = z.infer<typeof MyTerms>;
/** GET /api/platform/terms/acceptances. */
export const Acceptances = z.object({
  nextCursor: z.string().nullable(), note: z.string(), zone: z.string(),
  acceptances: z.array(z.object({ id: z.string(), staffId: z.string(), staffName: z.string(), versionId: z.string(), kind: z.string(), version: z.string(), url: z.string(), acceptedAt: z.string(), forFirm: z.boolean() })),
});
export type Acceptances = z.infer<typeof Acceptances>;

/** A stored kind in plain words (EXPERIENCE §5). An unknown kind still reads as words. */
const KIND: Record<string, string> = { TERMS_OF_SERVICE: "terms of service", PRIVACY_NOTICE: "privacy notice", DATA_PROCESSING: "data processing terms" };
export const kindWords = (kind: string) => KIND[kind] ?? kind.toLowerCase().replace(/_/g, " ");
/** "Privacy notice": the kind at the start of a line. */
export const kindLabel = (kind: string) => { const w = kindWords(kind); return w.charAt(0).toUpperCase() + w.slice(1); };
/** "terms of service", "terms of service and privacy notice", "a, b and c". */
export const listWords = (kinds: string[]) => (kinds.length < 2 ? kinds.join("") : `${kinds.slice(0, -1).join(", ")} and ${kinds[kinds.length - 1]}`);
/** IR-9: a version stored as a date ("sample-2026-11-15", "2026-11-15") reads as the date, "15 Nov 2026"; any other
 *  version is shown as stored. The stored value is unchanged (it is what an acceptance records). */
export const versionWords = (version: string) => {
  const m = /^(?:sample-)?(\d{4})-(\d{2})-(\d{2})$/.exec(version.trim());
  const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  if (!m || !d || d.getUTCDate() !== +m[3] || d.getUTCMonth() !== +m[2] - 1) return version;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace("Sept", "Sep");
};
/** QA-922: a moment in words in the firm's zone, "8 Dec 2026, 20:34" (never the browser's all-number toLocaleString()). */
export const momentWords = (iso: string, zone: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone })
  .format(new Date(iso)).replace("Sept", "Sep").replace(" at ", ", ");
/** "Toronto time" for America/Toronto, "UTC" for UTC: the zone named once under the table. */
export const zoneWords = (zone: string) => (zone === "UTC" || zone === "Etc/UTC" ? "UTC" : `${(zone.split("/").pop() ?? zone).replace(/_/g, " ")} time`);
/** Only an https link, or a path on this site (never "//host", break m2), is shown as a link: a stored url is data. */
export const safeUrl = (url: string) => {
  if (/^\/(?![/\\])./.test(url)) return url;
  try { const u = new URL(url); return u.protocol === "https:" ? u.href : null; } catch { return null; }
};
