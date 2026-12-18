// One formatter for dates and times on staff screens (QA-613, QA-813; Desk 5's one-formatter plan): every date is
// written "2 Dec 2026" and every date with a time "2 Dec 2026, 06:46" (24-hour clock), always in a named zone, never the
// browser's: a staff screen passes the firm's zone (useFirmZone, firm-zone.ts), a stored calendar day or a money day
// passes "UTC" (the day it was stored as). The month names are our own three letters ("Sep", never the locale's
// "Sept"), as the money module's day() writes them. Pure code, no React: tests/check_one_formatter.ts calls it directly.
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
/** What a label shows while the firm's zone is still loading: never a time in the wrong zone, never a broken sentence. */
export const LOADING_TIME = "…";
const PARTS = new Map<string, Intl.DateTimeFormat>();
function parts(iso: string, zone: string): Record<string, string> | null {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  let f = PARTS.get(zone);
  if (!f) { f = new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); PARTS.set(zone, f); }
  return Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
}

/** "2 Dec 2026": the day `iso` falls on in `zone`. An empty or unreadable value reads "". */
export function dateWords(iso: string | null | undefined, zone: string): string {
  const p = iso ? parts(iso, zone) : null;
  return p ? `${Number(p.day)} ${MONTHS[Number(p.month) - 1]} ${p.year}` : "";
}

/** "2 Dec 2026, 06:46": the moment `iso` in `zone`, on a 24-hour clock. An empty or unreadable value reads "". */
export function dateTimeWords(iso: string | null | undefined, zone: string): string {
  const p = iso ? parts(iso, zone) : null;
  return p ? `${Number(p.day)} ${MONTHS[Number(p.month) - 1]} ${p.year}, ${p.hour}:${p.minute}` : "";
}

/** "Toronto time" for America/Toronto, "UTC" for UTC or Etc/UTC: the zone named once under a list of times (QA-1310: one
 *  caption, never "Times in America/Toronto." on one card and "Times in Toronto time." on the next). */
export const zoneWords = (zone: string) => (zone === "UTC" || zone === "Etc/UTC" ? "UTC" : `${(zone.split("/").pop() ?? zone).replace(/_/g, " ")} time`);

/** "2026-12-02": the calendar day `at` falls on in `zone` (the firm's "today" is its own day, not the browser's or UTC's). */
export function ymdIn(zone: string, at: Date | string = new Date()): string {
  const p = parts(typeof at === "string" ? at : at.toISOString(), zone);
  return p ? `${p.year}-${p.month.padStart(2, "0")}-${p.day.padStart(2, "0")}` : "";
}

/** QA-1129 (UXL-07, long numbers chunked): a phone number as a person reads it. A 10-digit North American number reads
 *  "416 555 0100", with its country code "+1 416 555 0100", and an extension follows as "ext. 12". A number of any other
 *  shape is left as it was typed (its grouping is not known). Takes a phone object ({ country_code, number, extension })
 *  or text; nothing reads "". */
export function phoneWords(phone: unknown): string {
  if (phone == null) return "";
  if (typeof phone !== "object") return chunk(String(phone));
  const p = phone as { country_code?: unknown; number?: unknown; extension?: unknown };
  const number = String(p.number ?? "").trim();
  if (!number) return "";
  const cc = String(p.country_code ?? "").replace(/^\+/, "").trim(), ext = String(p.extension ?? "").trim();
  const tail = ext ? ` ext. ${ext}` : "";
  // Only a North American number (country code 1, or none given) is grouped 3-3-4; another country's number keeps the
  // grouping it was typed with. Review r1 N1: a number that already carries its "+1" never reads "+1 +1 …".
  if (cc && cc !== "1") return `+${cc} ${number}${tail}`;
  const grouped = chunk(number);
  return `${cc && !grouped.startsWith("+1 ") ? "+1 " : ""}${grouped}${tail}`;
}
function chunk(text: string): string {
  const t = text.trim(), m = /^(\+?1)?(\d{3})(\d{3})(\d{4})$/.exec(t.replace(/[\s().-]/g, ""));
  return m ? `${m[1] ? "+1 " : ""}${m[2]} ${m[3]} ${m[4]}` : t;
}
