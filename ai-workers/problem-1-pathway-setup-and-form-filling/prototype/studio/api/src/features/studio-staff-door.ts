// IJ-4 (P-841 ruling 4: "the Studio moves to real sign-in now, everywhere, before Release 1"; design/front-door-concept-
// 2026-11-25.md §5): the Studio's door. A configuration request (core.ts STUDIO_SIDE: every /api path that is neither the
// case side nor another guard's) that carries one of our own staff's sessions runs as that staff member:
//   * the session travels as `x-system-session` (never Authorization: a bearer token of our staff is walled to
//     /api/system, system-identity/guard.ts SystemPlaneWall, and a bearer here is a link's, refused by ConfigReadGuard);
//   * PF-4s's own check reads it (SystemIdentity.authenticate: two-step done, active, not ended; a firm staff session is
//     403 FIRM_SESSION_REFUSED, anything else not valid 401), then PF-116's idle and maximum-age check when this server
//     has it (as the system guard runs it);
//   * the person's Studio duties are their system/content:* keys, nothing else (keys.ts contentDutiesOf): none of them
//     (Support, Billing, a Platform Owner) is 403 NOT_CONTENT_STAFF on every configuration route, reads included;
//   * a firm staff session (`x-staff-session`) on a configuration route is 403 FIRM_SESSION_REFUSED: the configuration
//     is never a firm's (never a firm session);
//   * the person goes on the request as req.systemStaff (PF-23's request scope then reads the audit actor as
//     `ourstaff:<id>`, OUR_STAFF, AUD-3a), and as a one-request marker in place of `x-actor`, so every configuration
//     route's `actorOf(<header>)` gives that staff member whatever x-actor named (the routes keep their shape, as IJ-1's
//     case door does). The route then checks the duty it needs (core.ts need) as before.
// A refusal of a session that names one of our staff writes one REFUSED line in plat_system_audit (SA-7-20), as the
// system guard's do. An allowed call writes no plat_system_audit line: the configuration's own audit_event lines name
// the person (Studio changes write one each). Features load in file-name order after core.ts's ConfigReadGuard, which
// leaves these requests to this door (core.ts studioSessionRequest). Test: tests/check_ij4_studio_session.ts.
import { Inject, Injectable, Optional, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { FIRM_SESSION, forgetSignedIn, markSignedIn, studioSessionRequest, SYSTEM_SESSION, type ContentStaffActor } from "../core.ts";
import type { Feature } from "../features.ts";
import { forbidden, unauthorized } from "../platform/identity/keys.ts";
import { contentDutiesOf, SYSTEM_BACKGROUND_HEADER, SYSTEM_ROLES, SYSTEM_SESSION_POLICY, type SystemSessionPolicyPort, type SystemStaffContext } from "../platform/system-identity/keys.ts";
import { SystemIdentity } from "../platform/system-identity/service.ts";

type DoorReq = { method: string; path?: string; url?: string; headers: Record<string, string | string[] | undefined>; systemStaff?: SystemStaffContext };
const TOKEN_MAX = 8192;
const first = (h: string | string[] | undefined) => (Array.isArray(h) ? h[0] : h);
const pathOf = (req: DoorReq) => String(req.path ?? req.url ?? "").split("?")[0];
export const FIRM_SESSION_HERE = "A firm's staff session cannot be used in the Product Studio: the configuration is set up by ExpatReady's own content staff. Sign in to our staff console.";
export const NOT_CONTENT_STAFF = "Your roles do not include a content role (content author, content reviewer or content approver), so the Product Studio is not open to you.";

/** The Studio's person for one of our staff (pure: their session and their content keys). */
export function contentActorOf(s: Pick<SystemStaffContext, "staffId" | "name" | "roles" | "keys">): ContentStaffActor {
  const roles = [...s.roles], keys = [...s.keys];
  return {
    id: `ourstaff:${s.staffId.toLowerCase()}`, persona: "content-staff", name: s.name,
    role: ["ExpatReady staff", ...roles.map((r) => SYSTEM_ROLES[r as keyof typeof SYSTEM_ROLES] ?? r)].join(" · "),
    duties: contentDutiesOf(keys), area: "studio",
    systemStaff: { staffId: s.staffId.toLowerCase(), roles, keys },
  };
}

@Injectable()
export class StudioStaffDoor implements CanActivate {
  constructor(@Optional() @Inject(SystemIdentity) private readonly identity?: SystemIdentity,
    /** PF-116: the auto-logout check (features/platform-staff-timeout.ts), when this app serves it. */
    @Optional() @Inject(SYSTEM_SESSION_POLICY) private readonly sessions?: SystemSessionPolicyPort) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== "http") return true;
    const req = ctx.switchToHttp().getRequest<DoorReq>(), path = pathOf(req);
    if (!studioSessionRequest(req.headers, path)) return true;
    if (req.headers[FIRM_SESSION] !== undefined) forbidden(FIRM_SESSION_HERE, "FIRM_SESSION_REFUSED");
    if (!this.identity) unauthorized("Sign-in for ExpatReady staff is not set up on this server.", "SIGN_IN_NOT_SET_UP");
    const token = first(req.headers[SYSTEM_SESSION]);
    const line = (who: Pick<SystemStaffContext, "staffId" | "name">, code: string) =>
      this.identity!.audit({ staff: who, method: req.method, route: path.slice(0, 300), target: {}, outcome: "REFUSED", code, reason: null, device: null });
    const staff = await this.identity!.authenticate(token && token.length <= TOKEN_MAX ? token : undefined, line);
    if (this.sessions) {
      const h = first(req.headers[SYSTEM_BACKGROUND_HEADER]), background = /^(GET|HEAD)$/i.test(req.method) && h?.trim() === "1";
      await this.sessions.check(staff, background, (code) => line(staff, code));
    }
    const actor = contentActorOf(staff);
    if (!actor.duties.length) { await line(staff, "NOT_CONTENT_STAFF"); forbidden(NOT_CONTENT_STAFF, "NOT_CONTENT_STAFF"); }
    req.systemStaff = staff;   // PF-23's request scope: this request's audit actor is ourstaff:<id>, OUR_STAFF (AUD-3a)
    const marker = markSignedIn(actor);
    req.headers["x-actor"] = marker;
    ctx.switchToHttp().getResponse<{ once?: (e: string, f: () => void) => void }>().once?.("close", () => forgetSignedIn(marker));
    return true;
  }
}

export default { providers: [StudioStaffDoor, { provide: APP_GUARD, useExisting: StudioStaffDoor }] } satisfies Feature;
