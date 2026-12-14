// PF-4s part 1 (SA-7-1, SA-7-11, SA-7-14, SA-7-20; SA-6-4): the one guard of /api/system/*, and the wall around it.
// The guard: bearer token → one of our own staff (service.ts: two-step done, active, session not ended) → the route's
// declared system/* keys, all of them (403 otherwise), and its reason when it asks for one (422 naming it otherwise) → one audit
// line, allowed or refused, written before the handler runs (no line, no call) → { staffId, name, roles, keys } on the
// request (req.systemStaff; read with systemStaffOf). It never sets a firm: these requests have none (SA-7-1).
// Every other path is left exactly as it was. Matching is by the route's declared access first, so a route is guarded
// whatever the letter case of the path it was reached by; core.ts's ConfigReadGuard leaves /api/system to this guard
// (its one line, a match of its own beside PF-4's).
// The wall: a session of our own staff is refused (403) on every path outside /api/system, before any other guard
// (SystemPlaneWall, installed on the HTTP server when the app is built, as PF-25's host routing): a staff token is valid
// only for the staff console (SA-7-1). The other way round, a firm staff session on /api/system is a 403 from the guard.
// At start-up every route under /api/system must declare its access (keys.ts) with system/* keys only, and no route
// outside it may; one that breaks either rule stops the start-up with its name.
import { Inject, Injectable, Optional, type CanActivate, type ExecutionContext, type OnModuleInit } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { HttpAdapterHost, ModulesContainer, Reflector } from "@nestjs/core";
import { PLATFORM_ACCESS, forbidden, problem } from "../identity/keys.ts";
import { REASON_MAX, SYSTEM_ACCESS, SYSTEM_BACKGROUND, SYSTEM_BACKGROUND_HEADER, SYSTEM_KEY, SYSTEM_PATH, SYSTEM_CHANGE, SYSTEM_REASON, SYSTEM_SESSION_POLICY, SYSTEM_STEP_UP, type SystemAccess, type SystemSessionPolicyPort, type SystemSessionView, type SystemStaffContext } from "./keys.ts";
import { correlationOf } from "../observability/hook.ts";
import { logPort } from "../observability/log.ts";
import { requestLine } from "../observability/metrics.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../http/input.ts";
import type { ZodType } from "zod";
import { PlatformClock } from "../identity/port.ts";
import { STEP_UP_SECONDS, STEP_UP_WORDS } from "../identity/session/step-up.ts";
import { SystemIdentity } from "./service.ts";
import type { CallLine } from "./staff.ts";
import { missingPermission } from "../../platform/identity/permission-words.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// PF-21d: a platform switch's key (POST /api/system/switches/:key, e.g. "platform.data-erasure") is the one /api/system path
// parameter that is not a record id; the switch service checks the same shape again before the database.
const SWITCH_KEY_RE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/;
const paramOk = (name: string, v: unknown) => typeof v === "string" && (name === "key" ? SWITCH_KEY_RE : UUID_RE).test(v);
const METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH", "ALL", "OPTIONS", "HEAD", "SEARCH"];
const join = (...p: string[]) => `/${p.map((s) => s.replace(/^\/+|\/+$/g, "")).filter(Boolean).join("/")}`;
const bearerOf = (h: string | string[] | undefined) => { const a = Array.isArray(h) ? h[0] : h; return typeof a === "string" ? /^Bearer\s+(\S+)$/i.exec(a.trim())?.[1] : undefined; };
/** Text that goes on an audit line: control and invisible format characters dropped (a NUL would make the line
 *  impossible to write, so a refused call would leave none; breaker m2), at most `max` characters, counted and cut by code
 *  point so a cut never splits a character in two (a lone surrogate half). */
export const lineText = (v: string, max: number) => [...v.replace(/[\p{Cc}\p{Cf}\u115F\u1160\u3164\uFFA0]/gu, "").trim()].slice(0, max).join("");   // and the Hangul fillers: letters that show as nothing (breaker m2)
const deviceOf = (h: string | string[] | undefined) => { const a = Array.isArray(h) ? h[0] : h; const t = typeof a === "string" ? lineText(a, 300) : ""; return t || null; };
/** A written reason: after the invisible characters go, at least one letter or digit, at most REASON_MAX (breaker m4). */
export const reasonOf = (v: unknown): string | null => { if (typeof v !== "string") return null; const t = lineText(v, REASON_MAX + 1); return /[\p{L}\p{N}]/u.test(t) && [...t].length <= REASON_MAX ? t : null; };

/** What a call affected: the route's path parameters, each cleaned for the line. */
const targetOf = (req: { params?: Record<string, unknown> }) => Object.fromEntries(Object.entries(req.params ?? {}).filter((e): e is [string, string] => typeof e[1] === "string").map(([k, v]) => [k, lineText(v, 200)]));

export type SystemRoute = { name: string; method: string; path: string; access: SystemAccess | undefined; firmAccess: boolean };

/** Every route of these controllers that is under /api/system or declares system access, with what it declares. */
export function systemRoutes(controllers: unknown[], reflector: Reflector): SystemRoute[] {
  const out: SystemRoute[] = [];
  for (const c of controllers) {
    const ctrl = c as (new (...a: never[]) => unknown) | undefined;
    if (!ctrl?.prototype) continue;
    const bases = ([] as string[]).concat(Reflect.getMetadata(PATH_METADATA, ctrl) ?? "");
    for (const key of Object.getOwnPropertyNames(ctrl.prototype)) {
      const handler = key === "constructor" ? undefined : (ctrl.prototype as Record<string, unknown>)[key];
      if (typeof handler !== "function" || Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue;
      const method = METHODS[Reflect.getMetadata(METHOD_METADATA, handler) as number] ?? "?", targets = [handler as () => unknown, ctrl];
      const access = reflector.getAllAndOverride<SystemAccess>(SYSTEM_ACCESS, targets), firmAccess = reflector.getAllAndOverride<unknown>(PLATFORM_ACCESS, targets) !== undefined;
      for (const b of bases) for (const p of ([] as string[]).concat(Reflect.getMetadata(PATH_METADATA, handler) ?? "")) {
        const path = join(b, p);
        if (access || SYSTEM_PATH.test(path)) out.push({ name: `${ctrl.name}.${key}`, method, path, access, firmAccess });
      }
    }
  }
  return out;
}

/** The start-up rules (default deny; SA-6-4: the two planes never mix). */
export function assertSystemRoutesDeclared(routes: SystemRoute[]) {
  const say = (r: SystemRoute) => `${r.name} (${r.method} ${r.path})`;
  const none = routes.filter((r) => !r.access).map(say);
  if (none.length) throw new Error(`Routes under /api/system with no declared system keys (default deny; add @SystemKeys, @AnySystemStaff or @SystemSignIn): ${none.join(", ")}`);
  const outside = routes.filter((r) => !SYSTEM_PATH.test(r.path)).map(say);
  if (outside.length) throw new Error(`Our own staff's access is declared only under /api/system (SA-7-1): ${outside.join(", ")}`);
  const mixed = routes.filter((r) => r.firmAccess).map(say);
  if (mixed.length) throw new Error(`A route under /api/system never also declares a firm's access (SA-6-4): ${mixed.join(", ")}`);
  const other = routes.filter((r) => r.access?.kind === "keys" && (!r.access.keys.length || r.access.keys.some((k) => !SYSTEM_KEY.test(k)))).map(say);
  if (other.length) throw new Error(`Routes under /api/system accept only system/* keys, at least one (SA-6-4): ${other.join(", ")}`);
}

type Req = { method: string; path?: string; url?: string; headers: Record<string, string | string[] | undefined>; params?: Record<string, unknown>; body?: unknown; route?: { path?: unknown }; systemStaff?: SystemStaffContext; systemLine?: CallLine; systemSession?: SystemSessionView };

@Injectable()
export class SystemGuard implements CanActivate, OnModuleInit {
  constructor(@Inject(Reflector) private readonly reflector: Reflector, @Inject(ModulesContainer) private readonly modules: ModulesContainer, @Inject(SystemIdentity) private readonly identity: SystemIdentity, @Inject(PlatformClock) private readonly clock: PlatformClock,
    /** PF-116: the auto-logout check (features/platform-staff-timeout.ts), when this app serves it. */
    @Optional() @Inject(SYSTEM_SESSION_POLICY) private readonly sessions?: SystemSessionPolicyPort) {}

  onModuleInit() {
    assertSystemRoutesDeclared(systemRoutes([...this.modules.values()].flatMap((m) => [...m.controllers.values()].map((w) => w.metatype)), this.reflector));
  }

  /** The route's declared pattern ("/api/system/firms/:id"), never the path itself. */
  private routeOf(ctx: ExecutionContext): string {
    const handler = ctx.getHandler();
    const base = ([] as string[]).concat(Reflect.getMetadata(PATH_METADATA, ctx.getClass()) ?? "")[0] ?? "", path = ([] as string[]).concat(Reflect.getMetadata(PATH_METADATA, handler) ?? "")[0] ?? "";
    return join(base, path);
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== "http") return true;
    const req = ctx.switchToHttp().getRequest<Req>();
    const access = this.reflector.getAllAndOverride<SystemAccess>(SYSTEM_ACCESS, [ctx.getHandler(), ctx.getClass()]);
    if (!access && !SYSTEM_PATH.test(req.path ?? req.url ?? "")) return true;
    if (!access) forbidden("This route declares no system keys, so it is refused (default deny).", "AUTHZ_UNCONFIGURED");
    if (access.kind === "sign-in") return true;   // the door writes its own line once it knows who signed in (service.ts)
    const route = this.routeOf(ctx), device = deviceOf(req.headers["user-agent"]), target = targetOf(req);
    const staff = await this.identity.authenticate(bearerOf(req.headers.authorization), (who, code) => this.identity.audit({ staff: who, method: req.method, route, target, outcome: "REFUSED", code, reason: null, device }));
    // PF-116 (SA-12-27 to SA-12-29): idle too long, or signed in too long ago → 401 SESSION_IDLE / SESSION_MAX_AGE, audited
    // REFUSED. A background read (the header, or a route that is one) never counts as the person's activity.
    if (this.sessions) {
      const h = req.headers[SYSTEM_BACKGROUND_HEADER], background = this.reflector.getAllAndOverride<boolean>(SYSTEM_BACKGROUND, [ctx.getHandler(), ctx.getClass()]) === true || (/^(GET|HEAD)$/i.test(req.method) && (Array.isArray(h) ? h[0] : h)?.trim() === "1");   // a read only: a change (Stay signed in) is always the person's (breaker m1)
      req.systemSession = await this.sessions.check(staff, background, (code) => this.identity.audit({ staff, method: req.method, route, target, outcome: "REFUSED", code, reason: null, device }));
    }
    const missing = access.kind === "keys" ? access.keys.filter((k) => !staff.keys.includes(k)) : [];
    const targets = [ctx.getHandler(), ctx.getClass()], now = this.clock.now();
    const reasonOf_ = this.reflector.getAllAndOverride<ZodType | true | undefined>(SYSTEM_REASON, targets);
    const wantsReason = reasonOf_ !== undefined, bodySchema = typeof reasonOf_ === "object" ? reasonOf_ : null;
    // R1.10 A4: a malformed record id is the one not-found (404), answered after the permission and step-up checks and before
    // any field is read, as every PF/FO door does (PF-28); every /api/system path parameter is a record id, except a switch's :key,
    // checked as a key (PF-21d).
    // Only on a route that asks for a reason: there the guard reads the body, so the not-found must come first; every other route
    // answers its own not-found in its own words (PF-17's "No such support ticket.").
    const badId = wantsReason && Object.entries((req as { params?: Record<string, unknown> }).params ?? {}).some(([k, v]) => !paramOk(k, v));
    // SA-7-10: a sign-in at most 5 minutes old (exactly 5 passes, as PF-4b's requireStepUp).
    const stale = this.reflector.getAllAndOverride<boolean>(SYSTEM_STEP_UP, targets) === true && now / 1000 - staff.authTime > STEP_UP_SECONDS;
    const reason = reasonOf((req.body as { reason?: unknown } | null | undefined)?.reason);
    // PF-28: a body that is not an object is a wrong type (422) before its reason is looked for.
    const notObject = wantsReason && (typeof req.body !== "object" || req.body === null || Array.isArray(req.body));
    const rawReason = (req.body as { reason?: unknown } | null | undefined)?.reason;
    const tooLong = typeof rawReason === "string" && [...lineText(rawReason, REASON_MAX + 1)].length > REASON_MAX;
    // R1.10 A4 (Lead 28): the reason is a field like any other: with the route's own schema read at the same time, one 422 names
    // every field that needs a change (an unknown one, a missing one, the reason), so a missing reason never hides the rest.
    const fields: Record<string, string> = {};
    if (!notObject) {
      // Only when the reason itself needs a change: with a good reason the route reads its own body in its own words and codes.
      // Review m1: never parsed for a caller who is refused first (no keys, a stale sign-in or a malformed id).
      if (wantsReason && bodySchema && (tooLong || !reason) && !missing.length && !stale && !badId) { const r = bodySchema.safeParse(req.body); if (!r.success) Object.assign(fields, fieldsOf(r.error)); }
      // A reason over its length is refused on every route that is sent one, as before (an optional reason too: breaker n2).
      if (tooLong) fields.reason = `A reason is at most ${REASON_MAX} characters.`;
      else if (wantsReason && !reason) fields.reason = `This needs a written reason (up to ${REASON_MAX} characters).`;
      else delete fields.reason;   // the guard's reading of the reason (cleaned, counted by character) stands for it
    }
    const code = missing.length ? "MISSING_PERMISSION" : stale ? "STEP_UP_REQUIRED" : badId ? "NOT_FOUND" : notObject ? "INVALID"
      : !Object.keys(fields).length ? null : tooLong ? "REASON_TOO_LONG" : wantsReason && !reason ? "REASON_REQUIRED" : "INVALID";
    // One line per call, allowed or refused, before the handler: a line that cannot be written stops the call (fail-closed).
    // An allowed change writes its own line instead, in the change's transaction (staff.ts).
    const change = this.reflector.getAllAndOverride<boolean>(SYSTEM_CHANGE, targets) === true;
    if (change && !code) req.systemLine = { staff, method: req.method, route, target, reason, device };
    else await this.identity.audit({ staff, method: req.method, route, target, outcome: code ? "REFUSED" : "ALLOWED", code, reason: wantsReason || change ? reason : null, device });
    if (missing.length) forbidden(missingPermission(missing), "MISSING_PERMISSION");
    if (stale) problem(401, "Confirm it's you", `${STEP_UP_WORDS} This change needs a sign-in in the last 5 minutes.`, { code: "STEP_UP_REQUIRED" });   // the same test as the line's (review n3)
    if (badId) problem(404, "Not found", "Not found.", { code: "NOT_FOUND" });
    if (notObject) problem(FIELD_ERROR_STATUS, "Check the details", "Send the details as one JSON object. Nothing was saved.", { code: "INVALID", fields: {} });
    if (code) { const n = Object.keys(fields).length; problem(FIELD_ERROR_STATUS, "Check the details", `${n === 1 ? "One field needs" : `${n} fields need`} a change: ${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(" ").slice(0, 600)} Nothing was saved.`, { code, fields }); }
    req.systemStaff = staff;
    return true;
  }
}

type WallReq = { method?: string; path?: string; url?: string; headers: Record<string, string | string[] | undefined> };
type WallRes = { setHeader(k: string, v: string): unknown; status(code: number): WallRes; type(t: string): WallRes; json(body: unknown): unknown };
export const SYSTEM_SESSION_ELSEWHERE = "An ExpatReady staff session works only in the staff console (/api/system). It cannot be used here.";

/** The wall's middleware: a bearer token that is a session of our own staff, on any path outside /api/system, is answered
 *  403 at once. Any other request goes on untouched (a firm's token, a link token and no token all fail the check). */
export function systemPlaneWall(identity: Pick<SystemIdentity, "isSystemSession">) {
  return (req: WallReq, res: WallRes, next: (e?: unknown) => void) => {
    const token = bearerOf(req.headers.authorization), t0 = performance.now();
    if (!token || SYSTEM_PATH.test(req.path ?? req.url ?? "")) return next();
    identity.isSystemSession(token).then((ours) => {
      if (!ours) return next();
      // It runs before PF-23's request middleware, so it gives its own request id and request line (review m3).
      const correlationId = correlationOf(req.headers["x-request-id"]);
      res.setHeader("X-Request-Id", correlationId);
      logPort.warn("system_session_elsewhere", { staffId: ours.staffId, method: req.method ?? "?", status: 403, correlationId });
      requestLine({ method: req.method ?? "?", route: "unmatched", status: 403, durationMs: performance.now() - t0, correlationId });
      res.status(403).type("application/problem+json").json({ type: "https://expatready.local/problems/system-session-elsewhere", title: "Not allowed", status: 403, detail: SYSTEM_SESSION_ELSEWHERE, message: SYSTEM_SESSION_ELSEWHERE, code: "SYSTEM_SESSION_ELSEWHERE" });
    }, next);
  };
}

/** Installs the wall when the app is built, so it runs before every guard and controller (a provider, not a line in
 *  main.ts: features add controllers and providers only). */
@Injectable()
export class SystemPlaneWall {
  constructor(@Inject(HttpAdapterHost) host: HttpAdapterHost, @Inject(SystemIdentity) identity: SystemIdentity) {
    const server = host.httpAdapter?.getInstance?.() as { use?: (fn: unknown) => unknown } | undefined;
    if (typeof server?.use !== "function") throw new Error("PF-4s: the HTTP server is not ready, so our own staff's sessions cannot be walled off from firm routes");
    server.use(systemPlaneWall(identity));
  }
}
