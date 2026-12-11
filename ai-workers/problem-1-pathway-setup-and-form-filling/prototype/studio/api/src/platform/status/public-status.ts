// PL-8 part 1 (CR-352; P-944, research §3 G4): the public status page's one read, GET /api/health/status. No sign-in, no
// person, no firm: five parts (App, Client links, Email, File uploads, IRCC form fill), each Working, Not working or
// Not checked yet, from the health checks already on main, and PF-113's maintenance messages (English and French) while
// maintenance mode is on; while it is on, the parts its guard closes read Under maintenance (breaker B2). It lives under /api/health, so the maintenance guard leaves it open (guard.ts).
//  * App and Client links: PF-23's readiness (the database and the job queue answer) and PF-119's firm sign-in check row
//    (Not working there makes App Not working); client links are served by the app.
//  * IRCC form fill: the app, and M1's fill queue read and well (api/src/health.ts: no form copy stuck in the queue).
//  * Email and File uploads: PF-119's stored check rows ("email", "files"): Working or a stand-in reads Working; Not
//    working, Not set up or out of date reads Not working; no row yet reads Not checked yet. The page never runs a check.
// Only those words leave: never a check's facts, error words, a region, a count or a commit (the internal pages keep them).
// The parts are read at most once every CACHE_MS (Sample 30 s) for every caller, each within PART_LIMIT_MS (Sample 5 s),
// so a public page cannot load the database; the maintenance state comes from PF-113's own cache (seen within 5 s).
// Never a model call or a paid call (US$0). The route and its Nest wiring: routes.ts (this file has no decorators, so a
// check imports it with no Nest set-up).
import type { IntegrationState } from "../integrations/checks.ts";
import type { MaintenanceView } from "../maintenance/state.ts";
import { logPort } from "../observability/log.ts";

export const PART_IDS = ["app", "client-links", "email", "files", "form-fill"] as const;
export type PartId = (typeof PART_IDS)[number];
export type PartState = "WORKING" | "NOT_WORKING" | "CHECKING" | "MAINTENANCE";
export type PublicMaintenance = { on: false } | { on: true; messageEn: string; messageFr: string; estimatedEnd: string | null };
export type PublicStatus = { asOf: string; maintenance: PublicMaintenance; parts: { id: PartId; state: PartState }[] };

/** Sample: how long one reading of the parts is shared by every caller, and how long each part may take. */
export const CACHE_MS = 30_000;
export const PART_LIMIT_MS = 5_000;

/** What the status reads: each a narrow view of a service on main (a test binds fakes). */
export type StatusSources = {
  ready(): Promise<{ status: "ok" | "bad" }>;
  health(): Promise<{ checks: { fill_queue: { ok: boolean | null } } }>;
  integrations(): Promise<{ items: { service: string; state: IntegrationState | null }[] }>;
  maintenance(): Promise<MaintenanceView>;
  now(): number;
};

const within = <T,>(ms: number, p: Promise<T>): Promise<T> => {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error(`no answer within ${ms} ms`)), ms); })]).finally(() => clearTimeout(t));
};
/** A check row's state as the public reads it. */
export const rowState = (s: IntegrationState | null | undefined): PartState => s === "WORKING" || s === "STAND_IN" ? "WORKING" : s == null ? "CHECKING" : "NOT_WORKING";
const settled = async <T,>(what: string, f: () => Promise<T>): Promise<T | null> => {
  try { return await within(PART_LIMIT_MS, Promise.resolve().then(f)); }
  catch (e) { logPort.warn("public_status_part_failed", { part: what, error: e instanceof Error ? e.name : "error" }); return null; }
};

/** The five parts from the health checks (a failed or late read counts as Not working, never a throw). */
export async function readParts(s: Omit<StatusSources, "maintenance" | "now">): Promise<PublicStatus["parts"]> {
  const [ready, health, rows] = await Promise.all([settled("app", () => s.ready()), settled("form-fill", () => s.health()), settled("integrations", () => s.integrations())]);
  const row = (service: string): PartState => rows ? rowState(rows.items.find((i) => i.service === service)?.state) : "NOT_WORKING";
  // App covers signing in (review Important 1): PF-119's firm sign-in row Not working makes it Not working; a row not
  // checked yet, or a check list that could not be read, leaves App to readiness.
  const app: PartState = ready?.status === "ok" && (!rows || row("firm-sign-in") !== "NOT_WORKING") ? "WORKING" : "NOT_WORKING";
  // Only a fill queue read and well is Working (review Nit 4): one that could not be read (ok null) is not.
  const fill: PartState = app === "WORKING" && health?.checks.fill_queue.ok === true ? "WORKING" : "NOT_WORKING";
  const by: Record<PartId, PartState> = { app, "client-links": app, email: row("email"), files: row("files"), "form-fill": fill };
  return PART_IDS.map((id) => ({ id, state: by[id] }));
}

/** Only the two messages and the end; "starting up" (the cache has not read once) is not maintenance here. */
export const publicMaintenance = (v: MaintenanceView | null): PublicMaintenance =>
  v && v.on && !v.unknown && v.messageEn && v.messageFr ? { on: true, messageEn: v.messageEn, messageFr: v.messageFr, estimatedEnd: v.estimatedEnd?.toISOString() ?? null } : { on: false };

/** The parts PF-113's guard closes while maintenance is on (served through /api routes outside /api/system and /api/health). */
export const CLOSED_IN_MAINTENANCE: readonly PartId[] = ["app", "client-links", "files", "form-fill"];
export const duringMaintenance = (parts: PublicStatus["parts"]): PublicStatus["parts"] => parts.map((p) => CLOSED_IN_MAINTENANCE.includes(p.id) ? { ...p, state: "MAINTENANCE" } : p);

export class PublicStatusReader {
  private last: { at: number; parts: PublicStatus["parts"] } | null = null;
  private reading: Promise<PublicStatus["parts"]> | null = null;
  constructor(private readonly s: StatusSources) {}
  private parts(): Promise<PublicStatus["parts"]> {
    if (this.last && this.s.now() - this.last.at < CACHE_MS) return Promise.resolve(this.last.parts);
    this.reading ??= readParts(this.s).then((parts) => { this.last = { at: this.s.now(), parts }; return parts; }).finally(() => { this.reading = null; });
    return this.reading;
  }
  async read(): Promise<PublicStatus> {
    const [parts, m] = await Promise.all([this.parts(), settled("maintenance", () => this.s.maintenance())]);
    const maintenance = publicMaintenance(m);
    // Breaker B2: while maintenance is on, the parts the guard closes (every firm and client route) read Under maintenance,
    // never Working; Email keeps its own check (the outbox keeps sending).
    return { asOf: new Date(this.last?.at ?? this.s.now()).toISOString(), maintenance, parts: maintenance.on ? duringMaintenance(parts) : parts };
  }
}
