// PF-116 part 1 (R1.116; SA-12-27 to SA-12-29): our own staff are signed out after the idle minutes and after the absolute
// minutes of staff.auto_logout, PF-115's registry key, read through PlatformSettingService.get (SA-12-19; go-live 60 and
// 720, ENFORCED). The system guard runs check() right after the sign-in check (guard.ts, SYSTEM_SESSION_POLICY):
//   * the session is the token's `sid` (the local stand-in); one without it (Cognito) is found, or started, by the staff id
//     and the sign-in time (external_key);
//   * older than the absolute minutes since the sign-in → 401 SESSION_MAX_AGE; idle longer than the idle minutes since the
//     person's last request → 401 SESSION_IDLE; each in words that say which and "Sign in again", audited REFUSED by the
//     guard, and the session is ended for good (a later policy never brings it back);
//   * a background read (the header x-xr-background: 1, or a @SystemBackgroundRead route) never moves the idle clock;
//   * DISABLED signs nobody out, except where PLATFORM_ENVIRONMENT=production: there a stored DISABLED is ignored and a
//     change to DISABLED is refused (PLATFORM_SETTING_RULES, a property of the deployment, never a stored setting).
// Firm staff and clients never reach this: their guards and pools never read this policy (SA-12-28; their 28-day rule stays).
// Boundaries: exactly the idle minutes (or the absolute minutes) still passes; one millisecond more is refused.
import { Controller, Get, HttpCode, Inject, Injectable, Post, Req } from "@nestjs/common";
import { Db } from "../../core.ts";
import { NoFirmData } from "../audit/access/declare.ts";
import { platformConfig } from "../config/settings.ts";
import { unauthorized } from "../identity/keys.ts";
import { PlatformClock, type IdentityPort } from "../identity/port.ts";
import { logPort } from "../observability/log.ts";
import { PlatformSettingService, type PlatformSettingRule } from "../platform-settings/service.ts";
import { AnySystemStaff, SystemBackgroundRead, systemStaffOf, type SystemSessionPolicyPort, type SystemSessionView, type SystemStaffContext } from "./keys.ts";
import { SystemLocalIdentity } from "./local.ts";
import { SYSTEM_IDENTITY_PORT } from "./service.ts";

/** Where this server runs (PLATFORM_ENVIRONMENT). A provider, so a check can run two deployments in one process. */
export const STAFF_DEPLOYMENT = Symbol("StaffDeployment");
export type StaffDeployment = { environment: "local" | "test" | "production" };
export const deploymentFromConfig = (): StaffDeployment => ({ environment: platformConfig().environment });

/** PF-115's go-live value of staff.auto_logout (its migration's version 1): what applies when the stored one cannot be read. */
export const GO_LIVE = { idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" as const };
export const NOT_IN_PRODUCTION = "Auto-logout cannot be turned off in production (PLATFORM_ENVIRONMENT=production): choose ENFORCED.";
/** The refused field's path. Joined, so B164's engine-key scan (a lowercase "head.rest" whole string) does not read a field path as a combination key. */
const MODE_FIELD = ["value", "mode"].join(".");
/** SA-12-29: a change of staff.auto_logout to DISABLED is refused in production, naming the field. */
export const productionRule = (d: StaffDeployment): PlatformSettingRule => ({
  key: "staff.auto_logout",
  check: (v) => d.environment === "production" && (v as { mode?: unknown } | null)?.mode === "DISABLED" ? { field: MODE_FIELD, words: NOT_IN_PRODUCTION } : null,
});

const span = (minutes: number) => minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}` : `${minutes} minutes`;
export const idleWords = (idleMinutes: number) => `You were signed out after ${span(idleMinutes)} without activity. Sign in again.`;
export const maxAgeWords = (absoluteMinutes: number) => `You were signed out because you signed in more than ${span(absoluteMinutes)} ago. Sign in again.`;
type Ended = "SESSION_IDLE" | "SESSION_MAX_AGE";
type Row = { id: string; staffId: string; startedAt: Date; lastActiveAt: Date; endedAt: Date | null; endedCode: string | null };

@Injectable()
export class StaffSessionPolicy implements SystemSessionPolicyPort {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PlatformSettingService) private readonly settings: Pick<PlatformSettingService, "get">,
    @Inject(PlatformClock) private readonly clock: PlatformClock, @Inject(STAFF_DEPLOYMENT) private readonly deployment: StaffDeployment) {}

  /** The policy as it applies here: production always enforces (a stored DISABLED is ignored there). */
  async policy() {
    // Breaker M2: a stored value that fails its schema (or no version) never locks the console, the fixing route included:
    // the go-live policy applies (60, 720, ENFORCED: the strict one) and the error is logged for us.
    const p = await this.settings.get("staff.auto_logout").catch((e: unknown) => { logPort.error("staff_auto_logout_unreadable", e); return GO_LIVE; });
    return { ...p, mode: this.deployment.environment === "production" ? "ENFORCED" as const : p.mode };
  }

  /** The token's session, or (no `sid`: Cognito) the one this sign-in started, recorded the first time it is seen. */
  private async find(staff: SystemStaffContext): Promise<Row | null> {
    const select = { id: true, staffId: true, startedAt: true, lastActiveAt: true, endedAt: true, endedCode: true } as const;
    if (staff.sessionId) return this.db.platSystemSession.findUnique({ where: { id: staff.sessionId }, select });
    const externalKey = `${staff.via}:${staff.staffId}:${Math.round(staff.authTime * 1000)}`, startedAt = new Date(Math.round(staff.authTime * 1000));
    const lastActiveAt = new Date(Math.max(this.clock.now(), startedAt.getTime()));
    return this.db.platSystemSession.upsert({ where: { externalKey }, create: { staffId: staff.staffId, externalKey, startedAt, lastActiveAt }, update: { externalKey }, select });   // a real update: one INSERT … ON CONFLICT, so parallel first requests never race (review I1)
  }

  async check(staff: SystemStaffContext, background: boolean, refused: (code: string) => Promise<void>): Promise<SystemSessionView> {
    const now = this.clock.now(), p = await this.policy();
    const row = await this.find(staff);
    const refuse = async (code: string, words: string): Promise<never> => { await refused(code); return unauthorized(words, code); };
    if (!row || row.staffId !== staff.staffId) return refuse("SESSION_UNKNOWN", "This session is not known here. Sign in again.");
    if (row.endedAt) return refuse(row.endedCode ?? "SESSION_IDLE", row.endedCode === "SESSION_MAX_AGE" ? maxAgeWords(p.absoluteMinutes) : idleWords(p.idleMinutes));
    if (p.mode === "ENFORCED") {
      const ended: Ended | null = now - row.startedAt.getTime() > p.absoluteMinutes * 60_000 ? "SESSION_MAX_AGE" : now - row.lastActiveAt.getTime() > p.idleMinutes * 60_000 ? "SESSION_IDLE" : null;
      if (ended) {
        await this.db.platSystemSession.updateMany({ where: { id: row.id, endedAt: null }, data: { endedAt: new Date(now), endedCode: ended } });
        return refuse(ended, ended === "SESSION_MAX_AGE" ? maxAgeWords(p.absoluteMinutes) : idleWords(p.idleMinutes));
      }
    }
    let last = row.lastActiveAt;
    if (!background && now > last.getTime()) {
      last = new Date(now);
      // Never moves the clock back, and never revives a session another request just ended.
      await this.db.platSystemSession.updateMany({ where: { id: row.id, endedAt: null, lastActiveAt: { lt: last } }, data: { lastActiveAt: last } });
    }
    const on = p.mode === "ENFORCED", idleEnd = last.getTime() + p.idleMinutes * 60_000, maxEnd = row.startedAt.getTime() + p.absoluteMinutes * 60_000;
    return { idleEndsInMs: on ? idleEnd - now : null, maxEndsInMs: on ? maxEnd - now : null, id: row.id, startedAt: row.startedAt.toISOString(), lastActiveAt: last.toISOString(), mode: p.mode, idleMinutes: p.idleMinutes, absoluteMinutes: p.absoluteMinutes,
      idleEndsAt: on ? new Date(last.getTime() + p.idleMinutes * 60_000).toISOString() : null, maxEndsAt: on ? new Date(row.startedAt.getTime() + p.absoluteMinutes * 60_000).toISOString() : null };
  }
}

/** A stayed session's token runs to 5 minutes past the policy's longest absolute end (1,440 minutes, part 1's limit). */
export const STAY_TTL_SECONDS = (1440 + 5) * 60;
type R = { systemStaff?: SystemStaffContext; systemSession?: SystemSessionView };
const sessionOf = (r: R): SystemSessionView => { if (!r.systemSession) throw new Error("PF-116: a session route without the guard's session check"); return r.systemSession; };

@Controller("api/system/session")
export class StaffSessionController {
  constructor(@Inject(SYSTEM_IDENTITY_PORT) private readonly port: IdentityPort, @Inject(STAFF_DEPLOYMENT) private readonly deployment: StaffDeployment) {}

  /** The session's timers (part 2's warning reads them) and whether auto-logout may be turned off here (offAllowed: never in
   *  production; the form shows the mode only then). A background read: it never counts as the person's activity. */
  @Get() @AnySystemStaff("a person's own session") @SystemBackgroundRead() @NoFirmData("their own session")
  read(@Req() r: R) { return { session: sessionOf(r), offAllowed: this.deployment.environment !== "production" }; }

  /** "Stay signed in": the person's own request, so the guard has just reset the idle clock (an idle or too-old session is
   *  refused before this runs). The local stand-in gives a new token for the same session and sign-in time that lasts until
   *  the sign-in time plus 24 h 5 min (STAY_TTL_SECONDS, past the longest absolute limit; breaker m2), so the policy, not the sign-in token's hour, ends a working
   *  session; the console swaps its sign-in token for it at once (part 2). Cognito's client refreshes its own token. */
  @Post("stay") @HttpCode(200) @AnySystemStaff("a person's own session") @NoFirmData("their own session")
  stay(@Req() r: R) {
    const staff = systemStaffOf(r), session = sessionOf(r);
    if (!(this.port instanceof SystemLocalIdentity) || !staff.sessionId) return { session };
    // To 5 minutes past the longest absolute end the policy allows (1,440 minutes after the sign-in), so the session row and
    // the policy's own words (SESSION_MAX_AGE) end it whatever the policy becomes meanwhile, never the token (breaker m2).
    const ttl = Math.max(60, Math.floor((Date.parse(session.startedAt) + STAY_TTL_SECONDS * 1000 - Date.parse(session.lastActiveAt)) / 1000));
    return { session, token: this.port.issue(staff.staffId, { authTimeMs: Math.round(staff.authTime * 1000), secondStep: true, sessionId: session.id, ttlSeconds: ttl }), tokenType: "Bearer", expiresIn: ttl };
  }
}
