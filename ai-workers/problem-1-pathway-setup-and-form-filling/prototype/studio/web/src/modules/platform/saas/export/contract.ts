// PF-11s (concept screens/PF-11s/concept.md, an addendum to PF-5s r2; AG-16-20 §3.5, SA-2-33, SA-2-38): the shapes of
// PF-11 part 1's routes (GET/POST /api/platform/firm-export, GET /api/platform/firm-export/:id/download) and the page's
// words. No React and no "@/" imports, so the browser check reads the same words in Node. Wording Sample; the words name
// no legal duty, no regulator and no number of years (SA-2-38, rule 7).
import { z } from "zod";

export const ExportRow = z.object({
  id: z.string(), operationId: z.string(), requestedBy: z.string(), requestedByName: z.string().nullable(),
  state: z.enum(["QUEUED", "READY", "DOWNLOADED", "EXPIRED", "FAILED"]), createdAt: z.string(), expiresAt: z.string().nullable(),
  downloadedAt: z.string().nullable(), sizeBytes: z.number().nullable(), sha256: z.string().nullable(), failedReason: z.string().nullable(),
});
export type ExportRow = z.infer<typeof ExportRow>;
export const ExportList = z.object({ items: z.array(ExportRow) });

/** PF-11's keys (service.ts EXPORT_KEYS): request and download are the Owner's; the history is the Owner's and Admins'. */
export const EXPORT_KEY = { request: "agent/firm-data-export:request", list: "agent/firm-data-export:list" } as const;
export const AUDIT_READ = "agent/audit:read";
export const PATHS = { hub: "/platform/your-data", export: "/platform/your-data/export", activity: "/platform/activity-log" } as const;

/** The state as a person reads it (concept C3): the five states of AG-16-20, one word each, and the pill's tone. */
export const STATE: Record<ExportRow["state"], { label: string; tone: "info" | "ok" | "warn" | "danger" | "neutral" }> = {
  QUEUED: { label: "Queued", tone: "info" },
  READY: { label: "Ready", tone: "ok" },
  DOWNLOADED: { label: "Downloaded", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  FAILED: { label: "Failed", tone: "danger" },
};

export const WORDS = {
  hubTitle: "Your data",   // QA-1315: "Security" is People › Security only
  hubIntro: "Download a copy of your firm's data and see who changed what.",
  title: "Export your firm's data",
  intro: "One download with your firm's clients, cases, documents and invoices, in open formats. Each download is recorded in the Activity log.",
  request: "Request a download",
  requesting: "Requesting…",
  queued: "We're making your download. This page updates by itself; you can leave it and come back.",
  ready: "Your download is ready. Press Download to save it.",
  ownerOnly: "Only the firm's Owner can request a download; only the person who requested it can download it.",
  noAccess: "Only the firm's Owner and Admins can see the firm's data downloads.",
  noAccessAsk: "Ask your firm's Owner if you need a copy.",
  empty: "No downloads requested yet.",
  requesterOnly: "Only the person who requested it can download it.",
  expiredHint: "Request a new download.",
  listError: "Could not load your firm's downloads. Please try again.",
  requestError: "We couldn't request the download. Nothing was requested. Try again.",
  requestUnknown: "We lost the answer, so we can't tell whether the download was requested. Check the history below; pressing again asks only once.",
  sessionChanged: "The download stopped because the person signed in changed. Nothing was saved.",
  downloadError: "We couldn't download the file. Try again.",
  panelTitle: "Download your data",
  panelKeep: "Download it now and keep your own copy for as long as your professional rules require.",
} as const;

/** "14 Jan 2027" (PF-5s's form, SA-2-38's example). */
export const day = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "date not known" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
export const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "time not known" : `${day(iso)}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`; };
export const size = (n: number | null) => n === null ? "" : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

/** SA-2-38: the hold page's and the cancellation's line, ExpatReady's own facts only (the deletion date when the record
 *  has one; with none, only how to download). Never a legal duty, a regulator or a number of years. */
export const panelLine = (deletionDate: string | null) => deletionDate ? `Your data will be permanently deleted on ${day(deletionDate)}. ${WORDS.panelKeep}` : WORDS.panelKeep;

/** The status region's words when the person's own request moves on (challenge M3): ready, or the server's reason. */
export const movedWords = (r: ExportRow) => r.state === "READY" ? WORDS.ready : r.state === "FAILED" ? `Your download failed: ${r.failedReason ?? "the reason is not known"}.` : null;

/** The row's second line: what the person can do or why not. */
export function rowNote(r: ExportRow, mine: boolean): string {
  if (r.state === "QUEUED") return "Being made.";
  if (r.state === "FAILED") { const why = r.failedReason ?? "the reason is not known"; return `Not made: ${why}.${/new one|new download/i.test(why) ? "" : " Request a new download."}`; }
  if (r.state === "EXPIRED") return `No longer available. ${WORDS.expiredHint}`;
  const until = r.expiresAt ? `Available until ${day(r.expiresAt)}.` : "";
  const done = r.state === "DOWNLOADED" && r.downloadedAt ? `Downloaded ${when(r.downloadedAt)}. ` : "";
  const bytes = r.sizeBytes !== null ? ` ${size(r.sizeBytes)}.` : "";
  return `${done}${until}${bytes}${mine ? "" : ` ${WORDS.requesterOnly}`}`.trim();
}

/** Whether the download button shows: the requester's own row, READY or DOWNLOADED and not expired (service.ts). */
export const canDownload = (r: ExportRow, staffId: string) => r.requestedBy === staffId && (r.state === "READY" || r.state === "DOWNLOADED");
/** The download's saved name from Content-Disposition (PF-11's firm-data-YYYY-MM-DD.zip), else a safe default. */
export const fileName = (disposition: string | null) => /filename="([A-Za-z0-9._-]+)"/.exec(disposition ?? "")?.[1] ?? "firm-data.zip";
