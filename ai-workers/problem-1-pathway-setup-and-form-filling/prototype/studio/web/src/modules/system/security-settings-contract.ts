// PF-115 part 2 (R1.115; concept screens/PF-115/concept-part2.md SR-1 to SR-7, §8): the pure parts of our console's Security
// settings page, Node-checkable. Part 1's GET /api/system/platform-settings as it answers, the client's own checks (only what
// the server checks, in its words: service.ts's APPROVED_DOMAINS and reasonOf), the values in words and the refusals in words.
// Named apart from PF-116's planned security-contract.ts, so the two never collide.
import { z } from "zod";

export const CONFIG_VIEW_KEY = "system/platform-config:view";
export const CONFIG_MANAGE_KEY = "system/platform-config:manage";
export const DOMAINS_KEY = "staff.approved_email_domains";
export const AUTO_LOGOUT_KEY = "staff.auto_logout";
export const REASON_LIMIT = 500;   // the server's REASON_MAX
export const DOMAINS_LIMIT = 50;   // Sample, as part 1

export const SettingVersion = z.object({ version: z.number(), value: z.unknown(), changedBy: z.string(), changedByName: z.string(), at: z.string(), reason: z.string(), revertOf: z.number().nullable() });
export type SettingVersion = z.infer<typeof SettingVersion>;
export const Setting = z.object({ key: z.string(), name: z.string(), version: z.number().nullable(), value: z.unknown(), valid: z.boolean(), versions: z.array(SettingVersion), canChange: z.boolean() });
export type Setting = z.infer<typeof Setting>;
export const SettingsRead = z.object({ settings: z.array(Setting) });
export type SettingsRead = z.infer<typeof SettingsRead>;

export const SECURITY_COPY = {
  title: "Security settings",
  lead: "Our own staff's sign-in rules. Firms are not affected.",
  domains: "Approved email domains",
  domainsLead: "Staff can be invited only on these domains.",
  addDomain: "Add a domain",
  add: "Add",
  remove: (d: string) => `Remove ${d}`,
  isNew: "New",
  notSaved: "Not saved yet",
  keepOne: "Keep at least one approved domain.",
  reason: "Reason (kept with the version)",
  reasonHint: `Why this change, in a few words (up to ${REASON_LIMIT} characters).`,
  save: "Save",
  saved: (n: number) => `Saved as version ${n}.`,
  reverted: (n: number, m: number) => `Saved as version ${n}, with version ${m}'s value.`,
  autoLogout: "Auto-logout",
  autoLogoutLead: "Our staff are signed out after this long without activity, and this long after signing in.",
  versions: "Versions",
  current: "Current",
  revertTo: "Revert to this version",
  revertTitle: (n: number) => `Revert to version ${n}?`,
  revertLead: (n: number) => `This saves a new version with version ${n}'s value; no version is changed or deleted.`,
  revertedFrom: (m: number) => `Reverted to version ${m}`,
  revert: "Revert",
  ownerOnly: "Only a Platform Owner changes this.",
  invalidOwner: "This stored value does not pass its rules; save a correct one or revert.",
  invalidReader: "This stored value does not pass its rules.",
  loadFailed: "Could not load the security settings. Please try again.",
  saveFailed: "Could not save. Nothing was lost; try again.",
  stale: "Changed by someone else since you opened this page. Their version is shown now; what you typed is kept.",
  same: "Nothing changed: that is already the value.",
  gone: "That version is no longer there; the list was reloaded.",
  notValid: (n: number) => `Version ${n} no longer passes this setting's rules, so it cannot be restored.`,
  forbidden: "Your roles no longer allow this.",
  theirs: (n: number) => `Their version ${n}:`,
  wouldRemove: "not in your list: saving yours would remove it",
  staleHow: "Load their version, then make your change again on top of it.",
  loadTheirs: "Load their version",
  revertDropsUnsaved: "Your unsaved changes to the list above are dropped when you revert.",
  confirmTitle: "Confirm it's you",
  confirmLead: "This change needs a sign-in in the last 5 minutes. Sign in again as yourself; what you typed stays and is sent after.",
  signInAgain: "Sign in again",
} as const;

/** service.ts's DOMAIN, the same pattern. */
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const DOMAIN_WORDS = "Each domain is a lower-case domain name, such as expatready.com.";

/** SR-1: the typed domain, trimmed of outer spaces only; anything else not right is said, never silently changed. */
export function domainProblem(typed: string, list: readonly string[]): string | null {
  const d = typed.trim();
  if (!d) return "Type a domain name, such as expatready.com.";
  if (!DOMAIN.test(d)) return DOMAIN_WORDS;
  if (list.includes(d)) return "Each domain once.";
  if (list.length >= DOMAINS_LIMIT) return `At most ${DOMAINS_LIMIT} domains.`;
  return null;
}

/** The server's reasonOf: at least one letter or digit, at most 500 characters (counted as characters). */
export function reasonProblem(r: string): string | null {
  if (!/[\p{L}\p{N}]/u.test(r)) return `This needs a written reason (up to ${REASON_LIMIT} characters).`;
  if ([...r.trim()].length > REASON_LIMIT) return `At most ${REASON_LIMIT} characters.`;
  return null;
}

export const domainsOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** The same value, as the server's `same` compares: lists in order, an object's keys in any order. */
const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable((v as Record<string, unknown>)[k])])) : v;
export const sameValue = (a: unknown, b: unknown) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

/** A span of minutes in words: "60 min", "12 h", "1 h 30 min". */
export function spanWords(m: number): string {
  const h = Math.floor(m / 60), r = m % 60;
  return !h ? `${m} min` : r ? `${h} h ${r} min` : `${h} h`;
}

const LOCAL = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short" });
/** SR-4 (review I-2): the reader's own time beside the UTC one, or null when the reader is on UTC. */
export const localWords = (iso: string): string | null => (new Date(iso).getTimezoneOffset() === 0 ? null : `your time ${LOCAL.format(new Date(iso))}`);

/** A setting's value in words (SR-4): the domains joined; the auto-logout "60 min idle · 12 h · Enforced". */
export function valueWords(key: string, v: unknown): string {
  if (key === DOMAINS_KEY) { const d = domainsOf(v); return d.length ? d.join(", ") : "None"; }
  if (key === AUTO_LOGOUT_KEY && v && typeof v === "object") {
    const a = v as { idleMinutes?: unknown; absoluteMinutes?: unknown; mode?: unknown };
    if (typeof a.idleMinutes === "number" && typeof a.absoluteMinutes === "number")
      return `${a.idleMinutes} min idle · ${spanWords(a.absoluteMinutes)} · ${a.mode === "ENFORCED" ? "Enforced" : a.mode === "DISABLED" ? "Off" : String(a.mode)}`;
  }
  return JSON.stringify(v);
}

/** Who changed it: the name kept with the version; a go-live seed says so. */
export const whoWords = (v: Pick<SettingVersion, "changedBy" | "changedByName">) => v.changedByName || (v.changedBy.startsWith("seed:") ? "ExpatReady (go-live value)" : "Not known");

/** M2: Revert shows only on a version whose value differs from the current value (else the server answers SAME_VALUE). */
export const canRevertTo = (s: Pick<Setting, "value" | "version">, v: Pick<SettingVersion, "version" | "value">) => v.version !== s.version && !sameValue(v.value, s.value);

/** m1: a 422's fields onto the form: value.N → the N-th domain, value → the list, reason → the reason; anything else → the summary. */
export function fieldsOnForm(fields: Record<string, string>): { domains: Record<number, string>; list: string | null; reason: string | null; other: string[] } {
  const out = { domains: {} as Record<number, string>, list: null as string | null, reason: null as string | null, other: [] as string[] };
  for (const [k, w] of Object.entries(fields)) {
    const m = /^value\.(\d+)$/.exec(k);
    if (m) out.domains[Number(m[1])] = w;
    else if (k === "value") out.list = w;
    else if (k === "reason") out.reason = w;
    else out.other.push(w);
  }
  return out;
}

/** A refusal in words (SR-3, §8 M2): our words for the codes we name, else the server's own sentence. */
export function refusalOf(status: number, code: string | undefined, detail: string | undefined, version?: number): { words: string; retry: boolean; reload: boolean } {
  if (status === 409 && code === "STALE_VERSION") return { words: SECURITY_COPY.stale, retry: false, reload: true };
  if (status === 409 && code === "SAME_VALUE") return { words: SECURITY_COPY.same, retry: false, reload: false };
  if (status === 404 && code === "VERSION_NOT_FOUND") return { words: SECURITY_COPY.gone, retry: false, reload: true };
  if (status === 409 && code === "VERSION_NOT_VALID") return { words: SECURITY_COPY.notValid(version ?? 0), retry: false, reload: false };
  if (status === 403) return { words: SECURITY_COPY.forbidden, retry: false, reload: false };
  if (status >= 500 || status === 0) return { words: SECURITY_COPY.saveFailed, retry: true, reload: false };
  return { words: detail || SECURITY_COPY.saveFailed, retry: false, reload: false };
}
