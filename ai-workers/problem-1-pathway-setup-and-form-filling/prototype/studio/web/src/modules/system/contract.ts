// PF-17 part 4 PR B (R1.93; concept r2 screens/PF-17-4/concept.md §4a-§4c, §5): our console's shapes and words, with no
// React, so the browser check reads the same words in Node. The answers are PF-17 parts 1 and 4's (`/api/system/firms`)
// and PF-4s's (`/api/system/me`); the session key and shape are j_93's (sessionStorage "xr-system-session").
import { z } from "zod";

/** Our console's session in this tab: {token, expiresAt} (ms), the firm side's shape under its own key (concept §4a). */
export const SESSION_KEY = "xr-system-session";
/** SA-07 Appendix A "Firm list and detail (read-only)". */
export const FIRM_READ_KEY = "system/firm:read";

export const SystemMe = z.object({ staffId: z.string(), name: z.string(), email: z.string(), roles: z.array(z.object({ code: z.string(), name: z.string().nullish() })), keys: z.array(z.string()) });
export type SystemMe = z.infer<typeof SystemMe>;

const Metric = z.enum(["seats", "active_individual_cases", "active_corporate_cases", "storage_mb"]);
export const Usage = z.object({ metric: Metric, used: z.number().nullable(), limit: z.number().nullable(), over: z.boolean(), asOf: z.string().nullish() });
export type Usage = z.infer<typeof Usage>;
export const Health = z.enum(["HELD", "ATTENTION", "OK", "NOT_LIVE"]);
export type Health = z.infer<typeof Health>;
export const FirmHealth = z.object({
  id: z.string(), name: z.string(), webAddress: z.string().nullable(), status: z.string(),
  plan: z.object({ code: z.string(), name: z.string() }).nullable(),
  subscription: z.object({ status: z.string(), trialEndsAt: z.string().nullable(), billingPeriod: z.string(), overdue: z.boolean() }).nullable(),
  lastStaffSignInAt: z.string().nullable(), usage: z.array(Usage), health: Health, reasons: z.array(z.string()), failedJobs: z.number().nullable(),
  /** PF-117 part 2 (SA-2-26, SA-7-30): the firm's account manager; `note` "account manager inactive" while they are not active. */
  accountManager: z.object({ staffId: z.string(), name: z.string(), active: z.boolean(), note: z.string().nullable() }).nullable().optional(),
  /** PF-118 (SA-2-40): marked Demo by our Owner or Admin, so left out of every Business number (SA-9-23). */
  demo: z.boolean().default(false),
});
export type FirmHealth = z.infer<typeof FirmHealth>;
export const FirmsPage = z.object({ firms: z.array(FirmHealth), page: z.number(), pageSize: z.number(), total: z.number(), complete: z.boolean(), failedJobsComplete: z.boolean(), note: z.string().optional() });
export type FirmsPage = z.infer<typeof FirmsPage>;

/** The health chips, All first (`?health=`), and each value's word and shape (text and shape, never colour alone: UXL-14). */
export const HEALTH_CHIPS: { value: Health | null; label: string }[] = [
  { value: null, label: "All" }, { value: "HELD", label: "Held" }, { value: "ATTENTION", label: "Needs attention" }, { value: "OK", label: "OK" }, { value: "NOT_LIVE", label: "Not live" }];
export const HEALTH_WORDS: Record<Health, { word: string; mark: string }> = {
  HELD: { word: "Held", mark: "■" }, ATTENTION: { word: "Needs attention", mark: "▲" }, OK: { word: "OK", mark: "●" }, NOT_LIVE: { word: "Not live", mark: "○" } };

export const COPY = {
  demoTitle: "A demo firm: left out of every Business number.",
  signInTitle: "Sign in to ExpatReady · Console",
  // SA7-AUTH-STG1: the stand-in's words only where the stand-in exists (the server's session/door says "stand-in"),
  // and (QA-1301) only where the firm's card shows its stand-in block (`useDemoChrome`: a local copy, not recording).
  signInLead: "For ExpatReady's own staff.",
  standInLead: "Local stand-in sign-in (second step taken), Sample data only.",
  cognitoLead: "Sign in with your work email and password, then the code from your authenticator app.",
  standInOff: "Sign-in for ExpatReady staff is not set up on this server.",
  doorUnknown: "Could not check how to sign in here.",
  expired: "Your session expired. Sign in again.",
  revoked: "Your session was ended by a Platform Owner. Sign in again.",
  deactivated: "This ExpatReady staff account has been deactivated. Ask a Platform Owner.",
  emailNeeded: "Enter your work email.",
  meFailed: "Could not check who is signed in.",
  firmsEmpty: "No firms match. Clear the search or pick All.",
  pastEnd: "No firms on this page.",
  figuresIncomplete: "Some firms' figures were not worked out on this filter; narrow the search.",
  failedCapped: "Only the oldest 10 000 failed jobs were read; newer ones may not be counted here.",
  failedUnknown: "Not known: the job queue could not be read just now.",
  loadFailed: "Could not load the firms. Please try again.",
} as const;

/** Why the session ended, for the card (concept §4a): our words for the codes we know, else the server's own words; null
 *  when the person signed out on purpose. */
export function endedWords(code: string | null, detail: string | null): string | null {
  if (!code) return null;
  if (code === "TOKEN_EXPIRED") return COPY.expired;
  if (code === "SESSION_REVOKED") return COPY.revoked;
  if (code === "STAFF_NOT_ACTIVE") return COPY.deactivated;
  // PF-116 part 2 (SR-5): our staff's auto-logout says which rule ended the session, in the server's words (with its span).
  if (code === "SESSION_IDLE") return detail || "You were signed out after a time without activity. Sign in again.";
  if (code === "SESSION_MAX_AGE") return detail || "You were signed out because your sign-in is too old. Sign in again.";
  return detail || COPY.expired;
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const DATE_TIME = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
/** A date the way the console shows it (UTC, named in the page's header line). */
export const dayWords = (iso: string) => DATE.format(new Date(iso));
export const momentWords = (iso: string | null) => (iso ? `${DATE_TIME.format(new Date(iso))} UTC` : "Never");

/** Plan state in words (concept §4c): the subscription as stored, a trial with its end date. */
export function planState(s: FirmHealth["subscription"]): string {
  if (!s) return "No subscription";
  switch (s.status) {
    case "TRIAL": return s.trialEndsAt ? `Trial ends ${dayWords(s.trialEndsAt)}` : "Trial";
    case "ACTIVE": return "Active";
    case "OVERDUE": return "Overdue";
    case "PAYMENT_HOLD": return "Payment hold";
    case "ENDED": return "Ended";
    default: return s.status;
  }
}

/** Failed jobs (BR-4, m1): the count; "N+" when the read reached its cap (never a bare 0 that may be wrong); "Not known". */
export function failedJobsText(n: number | null, complete: boolean): string {
  if (n === null) return "Not known";
  return complete ? String(n) : `${n}+`;
}

/** One usage figure: "used / limit", "Unlimited" for no limit, "over" when over; storage in MB, "—" when never measured. */
export function usageText(u: Usage | undefined): string {
  if (!u) return "—";
  if (u.used === null) return "—";
  const unit = u.metric === "storage_mb" ? " MB" : "";
  return `${u.used.toLocaleString("en-CA")} / ${u.limit === null ? "Unlimited" : `${u.limit.toLocaleString("en-CA")}${unit}`}${u.over ? " over" : ""}`;
}

/** The API's query for the page's address: health, q and page only (anything else is not sent). */
export function firmsQuery(p: URLSearchParams): string {
  const out = new URLSearchParams();
  for (const k of ["health", "q", "page"]) { const v = p.get(k); if (v) out.set(k, v); }
  const s = out.toString();
  return s ? `?${s}` : "";
}

// ------------------------------------------------------------------------------------------------ PR C: the support queue
// PF-17 part 4 PR C (concept r2 §4d, §4e, BR-5 to BR-7; SA-10 §3.2, §3.4): the queue's and one ticket's shapes (PF-17 part
// 2's answers, part 4's `firm.plan`) and their words.
/** SA-10 §10 (Sample, Unconfirmed: SA10-X3 pending): reading the queue, and replying. */
export const SUPPORT_LIST_KEY = "system/support:list";
export const SUPPORT_MANAGE_KEY = "system/support:manage";
export const TicketStatus = z.enum(["OPEN", "WAITING_ON_SUPPORT", "WAITING_ON_FIRM", "CLOSED"]);
export type TicketStatus = z.infer<typeof TicketStatus>;
const FirmRef = z.object({ id: z.string(), key: z.string(), name: z.string(), plan: z.object({ code: z.string(), name: z.string() }).nullable() });
export const QueueItem = z.object({ id: z.string(), firm: FirmRef, subject: z.string(), status: TicketStatus, page: z.string(), raisedByName: z.string().nullable(), messages: z.number(), createdAt: z.string(), updatedAt: z.string() });
export type QueueItem = z.infer<typeof QueueItem>;
export const QueuePage = z.object({ tickets: z.array(QueueItem), page: z.number(), pageSize: z.number(), total: z.number() });
export const QueueMessage = z.object({ id: z.string(), authorKind: z.enum(["FIRM_STAFF", "SUPPORT"]), authorName: z.string().nullable(), body: z.string(), files: z.array(z.number()), createdAt: z.string() });
export const QueueTicket = QueueItem.omit({ messages: true }).extend({ messages: z.array(QueueMessage) });
export type QueueTicket = z.infer<typeof QueueTicket>;

/** The status chips (`?status=`), All first: the server already puts the tickets waiting on us first (SA-10 §3.2). */
export const STATUS_CHIPS: { value: TicketStatus | null; label: string }[] = [
  { value: null, label: "All" }, { value: "OPEN", label: "New" }, { value: "WAITING_ON_SUPPORT", label: "Waiting on us" }, { value: "WAITING_ON_FIRM", label: "Waiting on firm" }, { value: "CLOSED", label: "Closed" }];
export const STATUS_WORDS: Record<TicketStatus, string> = { OPEN: "New", WAITING_ON_SUPPORT: "Waiting on us", WAITING_ON_FIRM: "Waiting on firm", CLOSED: "Closed" };

export const SUPPORT_COPY = {
  empty: "No tickets here.",
  // Round 2 (review #8, breaker m6): concept r2's "the firm can reopen it by writing again" is untrue (the API and a
  // database trigger refuse any message on a closed ticket); recorded in challenge.md, Build discoveries.
  closed: "This ticket is closed. No more replies can be sent; the firm raises a new ticket if it needs more help.",
  closedWhileWriting: "This ticket was closed while you were writing. Your reply was not sent.",
  sent: "Reply sent. The ticket is now waiting on the firm.",
  pastEnd: "No tickets on this page.",
  showAll: "Show every ticket",
  noManage: "You can read this ticket. Replying needs the support manage key.",
  replyLabel: "Reply (the firm will see this)",
  loadFailed: "Could not load the support queue. Please try again.",
  noPlan: "No live plan",
} as const;

/** A ticket's age or wait in plain words: minutes, hours, then days (BR-6; whole units, rounded down). */
export function ageWords(fromIso: string, now: number): string {
  const m = Math.max(0, Math.floor((now - Date.parse(fromIso)) / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`;
}

/** The API's query for the Support page's address: status, firm and page only. */
export function queueQuery(p: URLSearchParams): string {
  const out = new URLSearchParams();
  for (const k of ["status", "firm", "page"]) { const v = p.get(k); if (v) out.set(k, v); }
  const s = out.toString();
  return s ? `?${s}` : "";
}

/** A refused filter or reply in words: the API's sentence, then each field by its label, never the raw parameter name. */
const FIELD_LABELS: Record<string, string> = { status: "Status", firm: "Firm", page: "Page", body: "Reply", health: "Health", q: "Search" };
export function refusalWords(detail: string, fields?: Record<string, string>): string {
  return `${detail}${fields ? ` ${Object.entries(fields).map(([k, v]) => `${FIELD_LABELS[k] ?? k}: ${v}`).join("; ")}` : ""}`;
}

// ------------------------------------------------------------------------------------------------ PF-113 part 2
// Maintenance mode in our console (concept screens/PF-113/concept-part2.md BR-1 to BR-7, §5): part 1's
// GET/POST /api/system/maintenance (key system/maintenance-mode:toggle, the Platform Owner only, Sample) and part 2's
// GET /api/system/maintenance/indicator (any signed-in staff member).
export const MAINTENANCE_KEY = "system/maintenance-mode:toggle";
export const MaintenanceIndicator = z.object({ on: z.boolean(), estimatedEnd: z.string().nullable(), known: z.boolean() });
export type MaintenanceIndicator = z.infer<typeof MaintenanceIndicator>;
export const MaintenanceRead = z.object({
  state: z.object({ on: z.boolean(), messageEn: z.string().nullable(), messageFr: z.string().nullable(), estimatedEnd: z.string().nullable(), reason: z.string().nullable(),
    changedBy: z.string().nullable(), changedByName: z.string().nullable(), changedAt: z.string().nullable() }),
  history: z.array(z.object({ seq: z.string(), on: z.boolean(), messageEn: z.string().nullable(), messageFr: z.string().nullable(), estimatedEnd: z.string().nullable(), reason: z.string(), actor: z.string(), actorName: z.string().nullable(), at: z.string() })),
});
export type MaintenanceRead = z.infer<typeof MaintenanceRead>;
/** Sample: part 1's limit, each language. */
export const MAINTENANCE_MESSAGE_MAX = 500;
/** Who, in words: the staff member's name; a seed or system change as ours; never an id (EXPERIENCE §5, challenge M1). */
export const maintenanceWho = (actor: string | null, name: string | null) => name ?? (actor && !actor.startsWith("staff:") ? "ExpatReady (automatic)" : "ExpatReady staff (no longer listed)");
export const MAINTENANCE_COPY = {
  title: "Maintenance mode",
  lead: "Closes every firm and client page with a message in English and French. Our console and the health checks stay open.",
  bandOn: "Maintenance is ON",
  bandWhat: "firms and clients see the maintenance page",
  bandEnd: (w: string) => `estimated end ${w}`,
  bandNoEnd: "no end time given",
  bandFailed: "Could not check maintenance just now; last known: ON",
  open: "Open Maintenance",
  offNow: "Off: firms and clients work as usual.",
  inForce: "In force now",
  historyEmpty: "No changes yet. Turning maintenance on closes every firm and client page; our console stays open.",
  turnOn: "Turn on maintenance", turnOff: "Turn off maintenance", change: "Change message or end",
  enHint: "Firms and clients see these words, English first, then French.",
  endHint: "Optional. Shown to firms and clients, and tells their pages when to check again. Picked in your own time zone; the UTC time is shown beside it.",
  reasonHint: "Kept on the audit line and in the Platform Owners' email.",
  offLead: "Turn maintenance off? Firms and clients get their pages back within about 30 seconds.",
  same: "Nothing changed: these are already the messages and end in force.",
  changedMeanwhile: (who: string, when: string) => `Changed by ${who} at ${when}; review before saving.`,
  turnedOn: "Maintenance is on. Firms and clients see the maintenance page within 5 seconds.",
  turnedOff: "Maintenance is off. Firms and clients get their pages back within about 30 seconds.",
  changed: "The message or end is changed.",
  loadFailed: "Could not load maintenance mode. Please try again.",
  saveFailed: "Could not save. Please try again.",
  preview: "What firms and clients will see",
} as const;
/** An ISO moment from a <input type="datetime-local"> value read in the browser's own zone, or null when blank or unreadable. */
export const localInputToIso = (v: string): string | null => { if (!v.trim()) return null; const t = new Date(v).getTime(); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
/** The <input type="datetime-local"> value of an ISO moment, in the browser's own zone. */
export const isoToLocalInput = (iso: string | null): string => { if (!iso) return ""; const d = new Date(iso), p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
