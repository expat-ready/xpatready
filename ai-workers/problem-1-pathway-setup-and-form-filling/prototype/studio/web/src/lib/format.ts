// One formatter for dates and times on staff screens (QA-613, QA-813; Desk 5's one-formatter plan): every date is
// written "2 Dec 2026" and every date with a time "2 Dec 2026, 06:46" (24-hour clock), always in a named zone, never the
// browser's: a staff screen passes the firm's zone (useFirmZone, firm-zone.ts), a stored calendar day or a money day
// passes "UTC" (the day it was stored as). Pure code, no React: tests/check_one_formatter.ts calls it directly.
const DATE = new Map<string, Intl.DateTimeFormat>(), DATE_TIME = new Map<string, Intl.DateTimeFormat>();
const of = (cache: Map<string, Intl.DateTimeFormat>, zone: string, opts: Intl.DateTimeFormatOptions) => {
  let f = cache.get(zone);
  if (!f) { f = new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: zone }); cache.set(zone, f); }
  return f;
};

/** "2 Dec 2026": the day `iso` falls on in `zone`. An empty value reads "". */
export function dateWords(iso: string | null | undefined, zone: string): string {
  if (!iso) return "";
  return of(DATE, zone, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

/** "2 Dec 2026, 06:46": the moment `iso` in `zone`, on a 24-hour clock. An empty value reads "". */
export function dateTimeWords(iso: string | null | undefined, zone: string): string {
  if (!iso) return "";
  const p = Object.fromEntries(of(DATE_TIME, zone, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`;
}
