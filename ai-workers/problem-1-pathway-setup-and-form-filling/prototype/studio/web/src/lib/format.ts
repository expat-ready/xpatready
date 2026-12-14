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
