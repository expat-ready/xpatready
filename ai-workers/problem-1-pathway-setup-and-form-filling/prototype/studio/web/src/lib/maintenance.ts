// PF-113 part 2 (R1.113; concept screens/PF-113/concept-part2.md BR-8 to BR-11; SA-12-20): the firm and client app's
// side of maintenance mode. While it is on, part 1's guard answers every /api path outside /api/system and /api/health
// with 503 { code: "MAINTENANCE_MODE", message: { en, fr }, estimatedEnd } (and Retry-After when it can say when). One
// observer around window.fetch notices that answer for every caller (the app's 34 module files that call fetch
// themselves included; the app uses no XMLHttpRequest, EventSource or sendBeacon), reads a copy of a 503 only, and
// changes nothing the caller gets. The page (components/maintenance-page.tsx) shows while `maintenanceState()` is on and
// asks again by itself: a 2xx or 4xx on GET /api/session means the door is open; a 503 MAINTENANCE_MODE, any other 5xx
// or no answer at all (a restart during maintenance) keeps it (challenge M2). The parts below the store have no window,
// so tests/check_pf113_maintenance_web.ts reads them in Node.

/** Sample (question 1, Lead 12 on #4845): the page asks again at least every 30 s and at most every 5 s; with no
 *  Retry-After, after 60 s, capped at 30 (challenge B1: the guard's Retry-After runs to 3600 s). */
export const WAIT_CAP_S = 30, WAIT_FLOOR_S = 5, WAIT_DEFAULT_S = 60;
/** Part 1's start-up answer comes with Retry-After 5 (`UNKNOWN_RETRY_S`): at or under this, the page shows no end line
 *  (challenge m4; the answer's own words say it is starting up). */
export const STARTING_UP_MAX_S = 10;
/** The open read the page asks with (`@OpenRead`, no person needed; closed by the guard while maintenance is on). */
export const PROBE_PATH = "/api/session";
/** Addresses the maintenance page never covers: our console (its calls are never closed) and the public status page
 *  (PL-8 breaker B1: it reads only an open route, and says maintenance itself; a Back from a covered page must lift it). */
export const NEVER_COVERED = /^\/(system|status)(\/|$)/;
/** Sample: a check with no answer after this long counts as no answer (a hung server, a half-open connection after a
 *  laptop sleeps), so the checks go on (break round 2, R2-I1). */
export const PROBE_TIMEOUT_S = 10;

/** One maintenance answer, with when this page received it (the next check and "late" are counted from it). */
export type MaintenanceAnswer = { en: string; fr: string; estimatedEnd: string | null; retryAfterS: number | null; receivedAt: number };

/** The path of a request the app made to its own origin, or null for any other origin. */
function ownPath(url: string, origin: string): string | null {
  try { const u = new URL(url, origin); return u.origin === origin ? u.pathname : null; } catch { return null; }
}
/** Is this a path whose 503 can be maintenance (an /api path outside /api/system and /api/health, as the guard closes)? */
export function watchedPath(path: string): boolean {
  const p = path.replace(/\/{2,}/g, "/");
  return /^\/api(\/|$)/i.test(p) && !/^\/api\/(system|health)(\/|$)/i.test(p);
}
/** Retry-After in seconds: a number of seconds or an HTTP date (RFC 9110 §10.2.3); null when absent or unreadable. */
export function retryAfterSeconds(header: string | null | undefined, now: number): number | null {
  if (header == null || !header.trim()) return null;
  const t = header.trim();
  if (/^\d+$/.test(t)) return Number(t);
  // An HTTP date always names its day and month in letters ("Fri, 04 Dec 2026 09:01:30 GMT"); "-5" or "12.5" is no date.
  const at = /[a-z]/i.test(t) ? Date.parse(t) : NaN;
  return Number.isFinite(at) ? Math.max(0, Math.ceil((at - now) / 1000)) : null;
}
/** How long the page waits before it asks again, in seconds: Retry-After (or 60 when none), capped at 30, at least 5. */
export function waitSeconds(retryAfterS: number | null): number {
  return Math.min(WAIT_CAP_S, Math.max(WAIT_FLOOR_S, retryAfterS ?? WAIT_DEFAULT_S));
}
/** The maintenance answer, when this response is one: a 503 on a watched path whose body says MAINTENANCE_MODE with both
 *  messages as text. Anything else (a 502, a 503 without the code, our console's paths) is an ordinary answer. */
export function maintenanceOf(path: string, status: number, body: unknown, retryAfter: string | null, now: number): MaintenanceAnswer | null {
  if (status !== 503 || !watchedPath(path) || !body || typeof body !== "object") return null;
  const b = body as { code?: unknown; message?: { en?: unknown; fr?: unknown } | null; estimatedEnd?: unknown };
  if (b.code !== "MAINTENANCE_MODE" || typeof b.message?.en !== "string" || typeof b.message?.fr !== "string") return null;
  const end = typeof b.estimatedEnd === "string" && Number.isFinite(Date.parse(b.estimatedEnd)) ? b.estimatedEnd : null;
  return { en: b.message.en, fr: b.message.fr, estimatedEnd: end, retryAfterS: retryAfterSeconds(retryAfter, now), receivedAt: now };
}
/** What the probe's answer means: "open" on a 2xx or 4xx; "still" on anything else, no answer (null) included. */
export function probeOutcome(status: number | null): "open" | "still" {
  return status !== null && status >= 200 && status < 500 ? "open" : "still";
}

// ------------------------------------------------------------------------------------------------ the store
let current: MaintenanceAnswer | null = null;
/** Where the focus was when the page first showed (put back on the return, BR-10). */
let focusBefore: HTMLElement | null = null;
export const takeFocusBefore = () => { const f = focusBefore; focusBefore = null; return f; };
const listeners = new Set<() => void>();
const emit = () => { for (const l of listeners) l(); };
export const maintenanceState = () => current;
export function onMaintenance(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
/** Set or clear the answer (the page clears it when the probe finds the door open). */
export function setMaintenance(a: MaintenanceAnswer | null) {
  if (!a && !current) return;
  if (a && !current && typeof document !== "undefined") { const el = document.activeElement as (HTMLElement | null); focusBefore = el && el !== document.body ? el : null; }
  current = a; emit();
}

/** Installs the observer once per page (a second call, Vite's hot reload included, changes nothing). The page's own
 *  probe goes through the same fetch, so a still-closed answer refreshes the messages and the wait. */
export function installMaintenanceWatch(w: { fetch: typeof fetch; location: { origin: string } } & Record<string, unknown>) {
  const MARK = "__xrMaintenanceWatch";
  if (w[MARK]) return;
  const inner = w.fetch.bind(w);
  const watched: typeof fetch = async (input, init) => {
    const res = await inner(input, init);
    if (res.status === 503) {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request).url;
      const path = ownPath(url, w.location.origin);
      if (path && watchedPath(path)) {
        // A copy of the 503 only (never a download), read without holding up the caller.
        void res.clone().json().then((body: unknown) => {
          const a = maintenanceOf(path, res.status, body, res.headers.get("retry-after"), Date.now());
          if (a) setMaintenance(a);
        }, () => undefined);
      }
    }
    return res;
  };
  w.fetch = watched;
  w[MARK] = true;
}

// ------------------------------------------------------------------------------------------------ the page's words
/** The firm and client page's words (concept §5). English final; French **Sample** until someone checks it (Lead 12). */
export const MAINTENANCE_COPY = {
  en: { heading: "ExpatReady is down for maintenance", end: "Estimated end:", noEnd: "No end time was given.", late: "It is taking longer than expected.",
    next: (t: string) => `This page checks again by itself (next check at ${t}). Anything you typed is kept; after we are back, press Save again if a save did not go through.`,
    back: "ExpatReady is back.", check: "Check now", checking: "Checking…" },
  fr: { heading: "ExpatReady est en maintenance", end: "Fin prévue :", noEnd: "Aucune heure de fin n'a été indiquée.", late: "Cela prend plus de temps que prévu.",
    next: (t: string) => `Cette page vérifie de nouveau d'elle-même (prochaine vérification à ${t}). Ce que vous avez saisi est conservé ; à notre retour, cliquez de nouveau sur Enregistrer si un enregistrement n'a pas abouti.`,
    back: "ExpatReady est de retour.", check: "Vérifier maintenant", checking: "Vérification…" },
} as const;
/** A moment in the reader's own time zone, with the zone's name (the firm page; the console shows UTC). */
export const localMoment = (iso: string, lang: "en" | "fr", zone?: string) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-CA",
  { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short", ...(zone ? { timeZone: zone } : {}) }).format(new Date(iso));
export const localClock = (ms: number, lang: "en" | "fr", zone?: string) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-CA",
  { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", ...(zone ? { timeZone: zone } : {}) }).format(new Date(ms));
