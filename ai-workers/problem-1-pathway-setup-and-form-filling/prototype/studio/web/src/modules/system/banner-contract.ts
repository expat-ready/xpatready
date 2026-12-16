// PF-114 part 2 (R1.114; concept-part2 §3, §6; SA-12-23): the console Banner page's pure parts, no React, so a Node check
// reads them (tests/check_pf114_banner_web.ts). The API is part 1's (api/src/platform/banner/contract.ts, P-905): these are
// its answers as the page parses them, the counter that counts as the server does, the words for each refusal, and the
// body an edit sends (only what changed). Times use the console's own helpers (localBox, fromLocalBox, momentWords).
import { z } from "zod";
import { fromLocalBox, localBox } from "./privacy/contract.ts";   // with .ts: the api type check reaches this file through tests/check_pf114_banner_web.ts

/** Part 1's MESSAGE_MAX (Sample). */
export const MESSAGE_MAX = 300;
export const BANNER_MANAGE_KEY = "system/platform-config:manage";

export const Severity = z.enum(["info", "warning"]);
export const StaffBanner = z.object({
  id: z.string(), version: z.number(), messageEn: z.string(), messageFr: z.string(), severity: Severity, dismissible: z.boolean(),
  startAt: z.string(), endAt: z.string(), status: z.enum(["scheduled", "current", "ended"]),
  createdByName: z.string(), createdAt: z.string(), endedAt: z.string().nullable(), endedByName: z.string().nullable(),
});
export type StaffBanner = z.infer<typeof StaffBanner>;
/** QA-873: a scheduled banner cancelled before its start (End now on a scheduled one ends it at its start, so it never
 *  showed): ended before its start (the server counts it started at its start). History says so, not a window that reads as if it ran. */
export const cancelledBeforeStart = (b: Pick<StaffBanner, "startAt" | "endedAt">) => b.endedAt !== null && Date.parse(b.endedAt) < Date.parse(b.startAt);
export const BannerList = z.object({ current: StaffBanner.nullable(), scheduled: z.array(StaffBanner), history: z.array(StaffBanner), canChange: z.boolean() });
export type BannerList = z.infer<typeof BannerList>;

const YOURS = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short" });
/** The reader's own time beside the console's UTC (concept BR-2; breaker m4): "4 Dec, 16:07 GMT+5:30". */
export const yourTime = (iso: string) => YOURS.format(new Date(iso));

/** The counter (challenge m4): the server trims, then counts characters (code points), so an emoji is one. */
export const messageLength = (s: string) => [...s.trim()].length;
export const counterWords = (s: string) => `${messageLength(s)} / ${MESSAGE_MAX}`;

export const COPY = {
  title: "Platform banner",
  lead: "Firms see one banner at a time on every page, in English and then French.",
  none: "No banner is showing. Firms see nothing.",
  noneScheduled: "Nothing scheduled.",
  noHistory: "No banners yet.",
  publishTitle: "Publish a banner",
  editTitle: "Edit the banner",
  startHint: (zone: string) => `Your time (${zone}); UTC shown under it. A start in the past means now.`,
  pickStart: "Pick the start: a date and a time.",
  pickEnd: "Pick the end: a date and a time.",
  endStale: "Changed by someone else since you opened this. Press again to end the banner as it stands now.",
  started: "Started; the start cannot change.",
  noLinks: "Links are not allowed: a web address shows as plain text.",
  dismissedStay: "People who already dismissed this banner do not see it again, even with new words. To reach everyone, end it and publish a new one.",
  comesBack: "It comes back for people who dismissed it.",
  reasonLabel: "Reason (optional; kept on the audit line)",
  endTitle: "End this banner now?",
  endLead: "Firms stop seeing it within about 5 minutes (at once on a page they open next).",
  cancelTitle: "Cancel this banner?",
  cancelLead: "Firms never see it.",
  endedMeanwhile: "This banner has ended or was cancelled meanwhile; it is in History now. Publish a new one.",
  readFailed: "Could not load the banners.",
  notYours: "Your roles do not include the permission this page needs.",
} as const;

/** What the page does with a refusal (concept BR-6, challenge M1): each code its own words and action; Retry only where a
 *  retry can succeed (a network error or a 5xx). */
export type Refusal =
  | { kind: "fields"; fields: Record<string, string> }
  | { kind: "overlap"; words: string }
  | { kind: "stale"; words: string }
  | { kind: "same"; words: string }
  | { kind: "ended"; words: string }
  | { kind: "gone"; words: string }
  | { kind: "forbidden"; words: string }
  | { kind: "signedOut" }
  | { kind: "retry"; words: string };
export function refusalOf(status: number | null, p: { code?: string; detail?: string; fields?: Record<string, string> } | null): Refusal {
  if (status === 401) return { kind: "signedOut" };
  if (status === 422 && p?.fields && Object.keys(p.fields).length) return { kind: "fields", fields: p.fields };
  switch (p?.code) {
    case "BANNER_OVERLAP": return { kind: "overlap", words: "Another banner is active then. End it first (End now), or choose a window that does not overlap it." };
    case "STALE_VERSION": return { kind: "stale", words: "Changed by someone else since you opened it; the dialog now shows the current banner." };
    case "SAME_VALUE": return { kind: "same", words: "Nothing changed." };
    case "BANNER_ENDED": return { kind: "ended", words: "This banner has ended meanwhile; it is in History now. Publish a new one." };
    case "BANNER_NOT_FOUND": return { kind: "gone", words: "This banner is no longer there." };
  }
  if (status === 403) return { kind: "forbidden", words: "Your roles no longer allow this." };
  if (status !== null && status < 500) return { kind: "fields", fields: { other: p?.detail ?? `The request was refused (${status}).` } };
  return { kind: "retry", words: "Could not save just now. Nothing was saved. Try again." };
}

/** The dialog's fields as typed (the times as datetime-local boxes in the browser's zone). */
export type Draft = { messageEn: string; messageFr: string; start: string; end: string; severity: "info" | "warning"; dismissible: boolean; reason: string };
export const blankDraft = (now: Date): Draft => ({ messageEn: "", messageFr: "", start: localBox(now), end: "", severity: "info", dismissible: true, reason: "" });
export const draftOf = (b: StaffBanner): Draft => ({ messageEn: b.messageEn, messageFr: b.messageFr, start: localBox(new Date(b.startAt)), end: localBox(new Date(b.endAt)),
  severity: b.severity, dismissible: b.dismissible, reason: "" });
/** A box as sent: its instant, or the typed text when unreadable (the API names the field). */
const sent = (box: string) => fromLocalBox(box) ?? box;

export function publishBody(d: Draft): Record<string, unknown> {
  const out: Record<string, unknown> = { messageEn: d.messageEn, messageFr: d.messageFr, startAt: sent(d.start), endAt: sent(d.end), severity: d.severity, dismissible: d.dismissible };
  if (d.reason.trim()) out.reason = d.reason.trim();
  return out;
}
/** An edit sends only what changed, and the version it saw (part 1's EditBody). A started banner never sends its start. */
export function editBody(b: StaffBanner, d: Draft): Record<string, unknown> {
  const was = draftOf(b), out: Record<string, unknown> = { expectedVersion: b.version };
  if (d.messageEn !== was.messageEn) out.messageEn = d.messageEn;
  if (d.messageFr !== was.messageFr) out.messageFr = d.messageFr;
  if (b.status === "scheduled" && d.start !== was.start) out.startAt = sent(d.start);
  if (d.end !== was.end) out.endAt = sent(d.end);
  if (d.severity !== was.severity) out.severity = d.severity;
  if (d.dismissible !== was.dismissible) out.dismissible = d.dismissible;
  if (d.reason.trim()) out.reason = d.reason.trim();
  return out;
}

/** The banner in the way of a window (concept BR-6 "Show it"): read from the page's own list, since the answer of an
 *  overlap the database caught names none (challenge m3). Null when none in the list overlaps. */
export function overlapping(list: BannerList, start: string | null, end: string | null, self: string | null): StaffBanner | null {
  if (!start || !end) return null;
  const s = Date.parse(start), e = Date.parse(end);
  return [list.current, ...list.scheduled].find((b) => b && b.id !== self && Date.parse(b.startAt) < e && s < Date.parse(b.endAt)) ?? null;
}
