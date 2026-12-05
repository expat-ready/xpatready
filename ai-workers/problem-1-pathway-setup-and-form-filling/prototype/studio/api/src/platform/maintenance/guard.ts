// PF-113 part 1 (R1.113; SA-12-20): the maintenance guard. While maintenance mode is on, every route under /api outside
// /api/system and /api/health (and below: M1's GET /api/health, PF-23's /api/health/live and /ready) answers 503
// { code: "MAINTENANCE_MODE", message: { en, fr }, estimatedEnd }, with Retry-After when an end is set. The state comes from
// MaintenanceCache (state.ts): within 5 seconds of a change, the last value read when the database cannot be read, and
// closed (UNKNOWN, Retry-After 5) until this process has read it once.
// One global check, registered by features/platform-maintenance.ts, never main.ts (#3421). It is installed on the HTTP
// server when the app is built (as PF-4s's SystemPlaneWall), not as a Nest APP_GUARD: global guards run in registration
// order, after main.ts's own and the earlier features' (core.ts's ConfigReadGuard, the case door, PF-4p's, PF-4's), which
// would answer 401 or 403 first, and read the database for sessions, before a guard registered here could answer 503
// (tests/check_pf113_maintenance.ts MM1: a case-side read without a person was a 401, the firm path in capitals a 403).
// Matching: Express routes ignore letter case and never resolve "." or ".." segments or percent-escapes, so a path is
// closed unless its own text (repeated slashes read as one) starts /api/system or /api/health (any case); every other /api path, matched by a route or
// not, is closed. Paths outside /api (the web app's own files) go on: the web app must load to show the maintenance page
// (part 2). Every method is closed, OPTIONS too (breaker m1: a preflight reached a session check and a form lookup); the
// web app calls its own origin, so no preflight is needed to read the 503.
import { Inject, Injectable } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { PlatformClock } from "../identity/port.ts";
import { correlationOf } from "../observability/hook.ts";
import { requestLine } from "../observability/metrics.ts";
import { MAINTENANCE_CACHE, type MaintenanceCache, type MaintenanceView } from "./state.ts";

/** The paths the guard closes while maintenance is on, and those it leaves open: our console and the health checks. */
export const API_PATH = /^\/api(\/|$)/i;
export const OPEN_DURING_MAINTENANCE = /^\/api\/(system|health)(\/|$)/i;
/** Sample: the shortest Retry-After, in seconds (when the estimated end has passed or is near), and the longest, so a
 *  client asks again at least hourly however far the end (maintenance is often turned off early). */
export const RETRY_FLOOR_S = 30, RETRY_CEIL_S = 3600;
/** Sample: Retry-After, in seconds, while this process has not yet read the state once (UNKNOWN; Lead 5, option C). */
export const UNKNOWN_RETRY_S = 5;
/** Repeated slashes count as one before the test, so "//api/platform/me" is closed as well (fail closed). */
export const closedDuringMaintenance = (path: string) => { const p = path.replace(/\/{2,}/g, "/"); return API_PATH.test(p) && !OPEN_DURING_MAINTENANCE.test(p); };

/** The answer while on (the body every closed route gives). */
export function maintenanceAnswer(v: MaintenanceView, now: number) {
  const end = v.estimatedEnd;
  return {
    retryAfter: v.unknown ? String(UNKNOWN_RETRY_S) : end ? String(Math.min(RETRY_CEIL_S, Math.max(RETRY_FLOOR_S, Math.ceil((end.getTime() - now) / 1000)))) : null,
    body: { type: "https://expatready.local/problems/maintenance-mode", title: "Down for maintenance", status: 503, detail: `${v.messageEn ?? ""} / ${v.messageFr ?? ""}`,
      code: "MAINTENANCE_MODE", message: { en: v.messageEn, fr: v.messageFr }, estimatedEnd: end?.toISOString() ?? null },
  };
}

type GuardReq = { method?: string; path?: string; url?: string; headers: Record<string, string | string[] | undefined> };
type GuardRes = { setHeader(k: string, v: string): unknown; status(code: number): GuardRes; type(t: string): GuardRes; json(body: unknown): unknown };

/** The guard's middleware: a closed path while maintenance is on is answered 503 at once; anything else goes on untouched. */
export function maintenanceGuard(cache: Pick<MaintenanceCache, "get">, now: () => number) {
  return (req: GuardReq, res: GuardRes, next: (e?: unknown) => void) => {
    const path = req.path ?? String(req.url ?? "").split("?")[0], t0 = performance.now();
    if (!closedDuringMaintenance(path)) return next();
    cache.get().then((v) => {
      if (!v.on) return next();
      const a = maintenanceAnswer(v, now()), correlationId = correlationOf(req.headers["x-request-id"]);
      // It runs before PF-23's request middleware, so it gives its own request id and request line (as the wall does).
      res.setHeader("X-Request-Id", correlationId);
      res.setHeader("Cache-Control", "no-store");
      if (a.retryAfter) res.setHeader("Retry-After", a.retryAfter);
      requestLine({ method: req.method ?? "?", route: "maintenance", status: 503, durationMs: performance.now() - t0, correlationId });
      res.status(503).type("application/problem+json").json(a.body);
    }, next);
  };
}

/** Installs the guard when the app is built, so it runs before every other guard and controller (a provider, not a line in
 *  main.ts: features add controllers and providers only). */
@Injectable()
export class MaintenanceGuard {
  constructor(@Inject(HttpAdapterHost) host: HttpAdapterHost, @Inject(MAINTENANCE_CACHE) cache: MaintenanceCache, @Inject(PlatformClock) clock: PlatformClock) {
    const server = host.httpAdapter?.getInstance?.() as { use?: (fn: unknown) => unknown } | undefined;
    if (typeof server?.use !== "function") throw new Error("PF-113: the HTTP server is not ready, so maintenance mode could not close the firm and client routes");
    server.use(maintenanceGuard(cache, () => clock.now()));
  }
}
