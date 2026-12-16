// PL-8 part 1 (CR-352): the public status page's words and its one answer's shape (GET /api/health/status, read with no
// sign-in). Words Sample; the maintenance messages are PF-113's own, typed by our staff in English and French.
import { z } from "zod";

export const STATUS_PATH = "/api/health/status";
/** How often the open page asks again (Sample): with the server's 30 s reading, a change shows within 2 minutes. */
export const REFRESH_MS = 60_000;
export const PART_LABEL = { app: "App", "client-links": "Client links", email: "Email", files: "File uploads", "form-fill": "IRCC form fill" } as const;
export const PART_HINT = {
  app: "Signing in, cases and the firm's pages.", "client-links": "The links clients open to answer questions and upload documents.",
  email: "Emails to firms and clients.", files: "Uploading and downloading documents.", "form-fill": "Filling the IRCC forms from a case.",
} as const;
export const STATE_WORDS = { WORKING: "Working", NOT_WORKING: "Not working", CHECKING: "Not checked yet", MAINTENANCE: "Under maintenance" } as const;
/** Sample: how long the page waits for one answer before it says the status could not be read (breaker B5). */
export const READ_TIMEOUT_MS = 15_000;
export const STATUS_COPY = {
  title: "Service status",
  subtitle: "Whether each part of ExpatReady is working now. It updates by itself every minute.",
  maintenance: "Under maintenance", maintenanceFr: "En maintenance",
  end: "Expected back:", endFr: "Retour prévu :", noEnd: "No end time was given.", noEndFr: "Aucune heure de fin n'a été indiquée."   /* the maintenance page's own words (breaker B6) */,
  allWorking: "Every part is working.", inMaintenance: "ExpatReady is under maintenance, so most parts are paused.", checking: "Some parts have not been checked yet. They are checked within 5 minutes of a start.", someNot: (n: number) => `${n} ${n === 1 ? "part is" : "parts are"} not working.`,
  checked: (t: string) => `Checked at ${t}${t.endsWith(".") ? "" : "."}`,   // "1:19 p.m." already ends with one (review Nit 2)
  unreadable: "The status could not be read just now",
  unreadableBody: "ExpatReady may be down or your connection may have dropped. This page asks again every minute.",
  trust: "How we keep your data safe:",
} as const;

export const PublicStatus = z.object({
  asOf: z.string(),
  maintenance: z.union([z.object({ on: z.literal(false) }), z.object({ on: z.literal(true), messageEn: z.string(), messageFr: z.string(), estimatedEnd: z.string().nullable() })]),
  parts: z.array(z.object({ id: z.enum(["app", "client-links", "email", "files", "form-fill"]), state: z.enum(["WORKING", "NOT_WORKING", "CHECKING", "MAINTENANCE"]) })),
}).refine((s) => s.parts.length === 5 && new Set(s.parts.map((p) => p.id)).size === 5, "the five parts")   // breaker B4: an empty or partial list is not good news
  .refine((s) => Number.isFinite(Date.parse(s.asOf)) && (!s.maintenance.on || s.maintenance.estimatedEnd === null || Number.isFinite(Date.parse(s.maintenance.estimatedEnd))), "readable dates");
export type PublicStatus = z.infer<typeof PublicStatus>;

export async function readStatus(): Promise<PublicStatus> {
  const r = await fetch(STATUS_PATH, { headers: { accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(READ_TIMEOUT_MS) });   // breaker B5: never "Reading…" forever
  if (!r.ok) throw new Error(`status ${r.status}`);
  return PublicStatus.parse(await r.json());
}
