// PF-116 part 2 (R1.116; concept screens/PF-116/concept-part2.md §8, §9; SA-12-27 to SA-12-29; WCAG 2.2 SC 2.2.1): the pure
// parts of our staff's auto-logout on screen, Node-checkable. Part 1's GET /api/system/session as it answers, the warning's
// timing and words, the form's own checks (part 1's schema, platform-settings/service.ts AUTO_LOGOUT, in its words) and a
// 422's fields onto the form. Beside PF-115's security-settings-contract.ts, which stays PF-115's.
import { z } from "zod";

export const SessionView = z.object({
  id: z.string(), startedAt: z.string(), lastActiveAt: z.string(), mode: z.enum(["ENFORCED", "DISABLED"]),
  idleMinutes: z.number(), absoluteMinutes: z.number(), idleEndsInMs: z.number().nullable(), maxEndsInMs: z.number().nullable(),
});
export const SessionRead = z.object({ session: SessionView, offAllowed: z.boolean() });
export type SessionRead = z.infer<typeof SessionRead>;

/** Sample (the requirements give none): the warning shows this long before the idle sign-out (SC 2.2.1 asks for ≥ 20 s). */
export const WARN_BEFORE_MS = 2 * 60_000;
/** Sample: the 12-hour notice shows at these times before the absolute end (challenge M4). */
export const MAX_NOTICE_AT_MS = [10 * 60_000, 2 * 60_000] as const;
/** Sample: the session clock re-reads the server this often while signed in (challenge M1). */
export const READ_EVERY_MS = 60_000;
/** Sample: keyboard or pointer input counts as activity at most this often (challenge M7, question 1), and at most a third
 *  of the idle minutes apart, so a person typing is never warned even at the 5-minute floor (round 3 challenge M1). */
export const PING_EVERY_MS = 5 * 60_000;
export const pingEveryMs = (idleMinutes: number) => Math.min(PING_EVERY_MS, Math.floor(idleMinutes * 60_000 / 3));
/** Sample: the read at the due end; no answer by then ends the session here (fail closed, challenge M2). */
export const END_READ_TIMEOUT_MS = 10_000;

/** Part 1's limits (Sample, as the row states them). */
export const IDLE = { min: 5, max: 240 } as const;
export const ABSOLUTE = { min: 60, max: 1440 } as const;

/** The server's span rule (session-policy.ts `span`): "1 hour", "12 hours", "45 minutes". */
export const span = (minutes: number) => minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}` : `${minutes} minutes`;
export const idleWords = (idleMinutes: number) => `You were signed out after ${span(idleMinutes)} without activity. Sign in again.`;
export const maxAgeWords = (absoluteMinutes: number) => `You were signed out because you signed in more than ${span(absoluteMinutes)} ago. Sign in again.`;

export const AUTO_LOGOUT_COPY = {
  warnTitle: "You will be signed out soon",
  warnLead: (idleMinutes: number) => `For your security you are signed out after ${span(idleMinutes)} without activity.`,
  warnIn: (ms: number) => `Signing out in ${clockWords(ms)}.`,
  warnHint: "Escape also keeps you signed in.",
  stay: "Stay signed in",
  signOut: "Sign out",
  stayFailed: "Could not reach the server. Try Stay signed in again.",
  hiddenTitle: "Signing out soon · Console",
  maxNotice: (at: string) => `Your session ends at ${at}. Save your work; you will need to sign in again.`,
  maxWhy: (absoluteMinutes: number) => `(${span(absoluteMinutes)} after you signed in; this cannot be extended.)`,
  maxTitle: "Your session ends soon",
  maxOk: "I understand",
  idle: "Sign out after this many minutes without activity",
  idleHint: `${IDLE.min} to ${IDLE.max}. People idle longer than this are signed out at their next action.`,
  absolute: "Sign out this many minutes after signing in",
  absoluteHint: `${ABSOLUTE.min} to ${ABSOLUTE.max.toLocaleString("en-GB")}.`,
  mode: "Mode",
  enforced: "Enforced",
  off: "Off in this environment (never in production)",
  summary: "Check the fields below.",
} as const;

/** m:ss, never negative (the visible countdown). */
export function clockWords(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** The countdown in words, for screen readers ("1 minute 45 seconds"; challenge m1). */
export function spokenWords(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60), r = s % 60;
  const parts = [m ? `${m} minute${m === 1 ? "" : "s"}` : "", r || !m ? `${r} second${r === 1 ? "" : "s"}` : ""].filter(Boolean);
  return `Signing out in ${parts.join(" ")}.`;
}

/** What the clock shows next, by the server's milliseconds: the idle warning (unless the 12-hour end comes first or within the
 *  idle end: challenge M4, round 3 m1), the 12-hour notice, or nothing (DISABLED). Times are ms from the answer. */
export function plan(s: Pick<z.infer<typeof SessionView>, "idleEndsInMs" | "maxEndsInMs">): { warnInMs: number | null; idleEndInMs: number | null; noticeInMs: number[]; maxEndInMs: number | null } {
  const idle = s.idleEndsInMs, max = s.maxEndsInMs;
  if (idle === null || max === null) return { warnInMs: null, idleEndInMs: null, noticeInMs: [], maxEndInMs: null };
  const maxFirst = max <= idle;   // round 3 m1: an idle end before the 12-hour end is warned; Stay helps until the 12-hour end
  return {
    warnInMs: maxFirst ? null : Math.max(0, idle - WARN_BEFORE_MS),
    idleEndInMs: maxFirst ? null : idle,
    noticeInMs: MAX_NOTICE_AT_MS.map((at) => Math.max(0, max - at)),
    maxEndInMs: max,
  };
}

/** The form's values as typed. */
export type Draft = { idle: string; absolute: string; mode: "ENFORCED" | "DISABLED"; reason: string };
export type DraftErrors = { idle?: string; absolute?: string; mode?: string; reason?: string; value?: string };

const whole = (t: string): number | null => (/^\s*\d+\s*$/.test(t) ? Number(t.trim()) : null);
/** Part 1's schema, in its words: whole minutes, the ranges, idle below absolute. Null when the value passes. */
export function draftProblems(d: Pick<Draft, "idle" | "absolute">): Omit<DraftErrors, "reason" | "mode"> | null {
  const e: DraftErrors = {}, i = whole(d.idle), a = whole(d.absolute);
  if (i === null) e.idle = "Minutes, a whole number.";
  else if (i < IDLE.min) e.idle = `At least ${IDLE.min} minutes.`;
  else if (i > IDLE.max) e.idle = `At most ${IDLE.max} minutes.`;
  if (a === null) e.absolute = "Minutes, a whole number.";
  else if (a < ABSOLUTE.min) e.absolute = `At least ${ABSOLUTE.min} minutes.`;
  else if (a > ABSOLUTE.max) e.absolute = "At most 1,440 minutes (24 hours).";
  if (!e.idle && !e.absolute && i! >= a!) e.idle = `The idle minutes must be fewer than the absolute minutes (${a}).`;   // QA-891: the rule, as the server says it
  return Object.keys(e).length ? e : null;
}
export const draftValue = (d: Draft) => ({ idleMinutes: Number(d.idle.trim()), absoluteMinutes: Number(d.absolute.trim()), mode: d.mode });
export function draftOf(v: unknown): Draft {
  const a = (v && typeof v === "object" ? v : {}) as { idleMinutes?: unknown; absoluteMinutes?: unknown; mode?: unknown };
  return { idle: typeof a.idleMinutes === "number" ? String(a.idleMinutes) : "", absolute: typeof a.absoluteMinutes === "number" ? String(a.absoluteMinutes) : "", mode: a.mode === "DISABLED" ? "DISABLED" : "ENFORCED", reason: "" };
}

/** A 422's fields onto the form (value.idleMinutes → Idle, …); anything else to the summary. */
export function autoLogoutFields(fields: Record<string, string>): { errors: DraftErrors; other: string[] } {
  const errors: DraftErrors = {}, other: string[] = [];
  for (const [k, w] of Object.entries(fields)) {
    if (k === "value.idleMinutes") errors.idle = w;
    else if (k === "value.absoluteMinutes") errors.absolute = w;
    else if (k === "value.mode") errors.mode = w;
    else if (k === "reason") errors.reason = w;
    else if (k === "value") errors.value = w;
    else other.push(w);
  }
  return { errors, other };
}
