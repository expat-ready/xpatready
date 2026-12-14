// FO-7s5 (R1.111; concept screens/fo-7s-money/concept-payments.md (j) "Exports"; AG-6-31 rules 1-4, §6, §8): what Money › Exports
// reads and sends, parsed at the edge, and its pure helpers. No imports from the app, so a test reads it in Node. FO-7r part 3's
// routes, each behind agent/billing:export: `POST /api/front-office/money/exports` {id, from, to, kinds} (202, one background
// job), `GET …/exports/:id` (QUEUED | READY | FAILED | EXPIRED, the files' links once ready, the row counts) and
// `GET …/exports/:id/:file` (the CSV; 410 once the link expired, 404 for another firm's export).
import { z } from "zod";

export const EXPORTS_HOME = "/money/exports";
/** AG-6-31 §8: the one key of the page, the menu item and every route. */
export const EXPORT_KEY = "agent/billing:export";

/** The files, in AG-6-31 rule 1's order; Credits is AG-6-29's credit ledger (FO-7r part 3, Lead 1 on #3887). */
export const KINDS = [
  { kind: "INVOICES", label: "Invoices" }, { kind: "PAYMENTS", label: "Payments" }, { kind: "REFUNDS", label: "Refunds" },
  { kind: "CREDIT_NOTES", label: "Credit notes" }, { kind: "WRITE_OFFS", label: "Write-offs" }, { kind: "CREDITS", label: "Credits" },
  { kind: "TRUST_LEDGER", label: "Trust ledger", trust: true },
] as const;
export type Kind = (typeof KINDS)[number]["kind"];
export const kindLabel = (k: string) => KINDS.find((x) => x.kind === k)?.label ?? "File";
/** The kinds offered: Trust ledger only while trust shows (the API refuses it otherwise, AG-6-59 r5-6). */
export const kindsFor = (trustShows: boolean) => KINDS.filter((k) => trustShows || !("trust" in k)).map((k) => k.kind as Kind);

export const ExportState = z.object({
  id: z.string(), state: z.enum(["QUEUED", "READY", "FAILED", "EXPIRED"]), from: z.string(), to: z.string(), zone: z.string(), kinds: z.array(z.string()),
  requestedAt: z.string(), expiresAt: z.string(), rows: z.record(z.string(), z.number().int()).nullable(),
  files: z.array(z.object({ kind: z.string(), url: z.string() })),
});
export type ExportState = z.infer<typeof ExportState>;

/** The state in words (concept (j)); the code word is never shown. */
export const STATE_WORDS: Record<ExportState["state"], { label: string; tone: string; words: string }> = {
  QUEUED: { label: "Preparing", tone: "info", words: "Still preparing. This page updates by itself when the files are ready." },
  READY: { label: "Ready", tone: "ok", words: "Your files are ready to download." },
  FAILED: { label: "Failed", tone: "danger", words: "This export failed. Start the export again, or choose a shorter period." },
  EXPIRED: { label: "Expired", tone: "neutral", words: "This link has expired. Start the export again." },
};
export const NO_RECORDS = "No records in this period";
export const EXPIRED_WORDS = STATE_WORDS.EXPIRED.words;

/** A period of days: both dates, to not before from (the API's rule too). */
export function periodProblem(from: string, to: string): { field: "from" | "to"; words: string } | null {
  if (!from) return { field: "from", words: "Choose the first day of the period." };
  if (!to) return { field: "to", words: "Choose the last day of the period." };
  if (to < from) return { field: "to", words: "The last day is before the first day." };
  return null;
}
/** GET …/exports/period: the zone a new export is cut in (the firm's, P-1026) and the default period, this month so far in
 *  the firm's days, as the server gives them: never the browser's clock nor the UTC day (QA-881). */
export const DefaultPeriod = z.object({ zone: z.string(), from: z.string(), to: z.string() });
export type DefaultPeriod = z.infer<typeof DefaultPeriod>;
/** The copy under an export: the zone its request was cut in (the firm's since P-1026; UTC for one requested before). */
export const cutWords = (zone: string) => `days are cut in ${zone}`;
/** "17 Nov 2026, 23:10 UTC" (review N2, N4: the invoices' day() passed in, so this file keeps no app import): the link's end,
 *  a moment, not a day of the period, labelled UTC (the period's days are the firm's since P-1026). */
export function whenWords(iso: string, day: (d: string) => string): string {
  const t = new Date(iso).toISOString();   // utc-day: the link's end is a moment shown in UTC and labelled so
  return `${day(t.slice(0, 10))}, ${t.slice(11, 16)} UTC`;
}
/** The export id in the page's address (?export=<id>), so a reload or a later visit finds it; anything else is no id. */
export const exportIdOf = (raw: string | null) => (raw && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw) ? raw.toLowerCase() : null);
