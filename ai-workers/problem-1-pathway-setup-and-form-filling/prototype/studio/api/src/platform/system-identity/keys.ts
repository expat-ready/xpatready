// PF-4s (SA-7-1, SA-7-11, SA-7-14; SA-6-4, BR-4): every route under /api/system/ is our own staff's, and declares what it
// needs. The system guard (guard.ts) refuses anything it was not given (default deny). A route declares one of:
//   @SystemKeys("system/firm:read", …)  the signed-in ExpatReady staff member must hold every key named;
//   @AnySystemStaff("why")              any signed-in ExpatReady staff member (their own identity);
//   @SystemSignIn("why")                no session yet: the sign-in door itself (the local stand-in only).
// A route under /api/system/ with none of these stops the start-up with its name, as does one of these on any other path.
// These routes accept system/* keys only; firm routes accept agent/* keys only (identity/keys.ts): the two never mix.
// @SystemReason() marks a route whose call must carry a written reason (`reason` in the body); it lands on the audit line.
import { SetMetadata } from "@nestjs/common";
import type { ZodType } from "zod";
import { unauthorized } from "../identity/keys.ts";

export const SYSTEM_ACCESS = "platform:system-access";
export type SystemAccess = { kind: "keys"; keys: string[] } | { kind: "any-staff"; why: string } | { kind: "sign-in"; why: string };

/** The paths the system guard owns, in any letter case (Express routes ignore case). A match of its own, apart from the
 *  firm guard's (identity/keys.ts PLATFORM_PATH). */
export const SYSTEM_PATH = /^\/api\/system(\/|$)/i;
export const SYSTEM_KEY = /^system\/[a-z][a-z0-9-]*:[a-z][a-z0-9.-]*$/;

const declare = (a: SystemAccess) => SetMetadata(SYSTEM_ACCESS, a);
export const SystemKeys = (...keys: string[]) => {
  if (!keys.length) throw new Error("SystemKeys: name at least one key (or use AnySystemStaff with a reason)");
  const other = keys.filter((k) => !SYSTEM_KEY.test(k));
  if (other.length) throw new Error(`SystemKeys: our own staff's routes accept only system/* keys (SA-6-4): ${other.join(", ")}`);
  return declare({ kind: "keys", keys });
};
export const AnySystemStaff = (why: string) => declare({ kind: "any-staff", why });
export const SystemSignIn = (why: string) => declare({ kind: "sign-in", why });

export const SYSTEM_STEP_UP = "platform:system-step-up";
/** A change that needs a sign-in in the last 5 minutes (SA-7-10; PF-4b's requireStepUp): 401 STEP_UP_REQUIRED otherwise. */
export const SystemStepUp = () => SetMetadata(SYSTEM_STEP_UP, true);
/** A staff-access change (staff.ts): when the guard allows it, the change writes the call's one line itself, in its own
 *  transaction with what changed, or a REFUSED line when its own rules refuse it (SA-7-12, SA-7-20). */
export const SYSTEM_CHANGE = "platform:system-change";
export const SystemChange = () => SetMetadata(SYSTEM_CHANGE, true);
export const SYSTEM_REASON = "platform:system-reason";
/** A route that needs a written reason. R1.10 A4: it may name its raw body schema, which the guard reads together with the
 *  reason when the reason needs a change, so one 422 names every field (an unknown one, the route's own and the reason)
 *  instead of the old 400 that hid them; a route's own business rules keep their answers (reset-mfa's IDENTITY_NOT_VERIFIED). */
export const SystemReason = (body?: ZodType) => SetMetadata(SYSTEM_REASON, body ?? true);
/** PF-116 (SA-12-27 to SA-12-29): the console's own background reads (a poll, a page that refreshes itself) send this header
 *  with "1", or the route says @SystemBackgroundRead(): either way the call never counts as the person's activity, so an
 *  open tab still reaches the idle sign-out. Any other call is the person's and resets the idle clock. */
export const SYSTEM_BACKGROUND_HEADER = "x-xr-background";
export const SYSTEM_BACKGROUND = "platform:system-background";
export const SystemBackgroundRead = () => SetMetadata(SYSTEM_BACKGROUND, true);
/** PF-116's session check (session-policy.ts), when the app serves it; the guard runs it right after the sign-in check. */
export const SYSTEM_SESSION_POLICY = Symbol("SystemSessionPolicy");
export type SystemSessionView = { id: string; startedAt: string; lastActiveAt: string; mode: "ENFORCED" | "DISABLED"; idleMinutes: number; absoluteMinutes: number; idleEndsAt: string | null; maxEndsAt: string | null;
  /** Milliseconds left by the server's clock (challenge B2: the console counts down from these, never from its own clock). */
  idleEndsInMs: number | null; maxEndsInMs: number | null };
export type SystemSessionPolicyPort = { check(staff: SystemStaffContext, background: boolean, refused: (code: string) => Promise<void>): Promise<SystemSessionView> };

/** A reason's length (Sample: no requirement gives one). */
export const REASON_MAX = 500;

/** The fixed staff roles (SA7-D8's six: codes and final display names; IJ-4's three content roles; seeded by the
 *  migrations, read from there). */
export const SYSTEM_ROLES = Object.freeze({
  "platform-owner": "Platform Owner", "platform-admin": "Admin", "platform-support": "Support",
  "platform-billing-ops": "Billing", "platform-content-publisher": "Content publisher", "platform-auditor": "Auditor",
  "platform-content-author": "Content author", "platform-content-reviewer": "Content reviewer", "platform-content-approver": "Content approver",
} as const);
/** IJ-4 (P-841 ruling 4): the Studio's duties, each from one system/content:* key (migration
 *  20261213200000_platform-system-identity__ij4_content_roles gives them to the three content roles). A staff member's
 *  duties in the Studio are exactly the keys they hold; none of these keys, no Studio. */
export const CONTENT_DUTY_KEYS = Object.freeze({ author: "system/content:author", review: "system/content:review", sme: "system/content:sme", approve: "system/content:approve" } as const);
export const contentDutiesOf = (keys: readonly string[]): string[] => Object.entries(CONTENT_DUTY_KEYS).filter(([, k]) => keys.includes(k)).map(([d]) => d);
export type SystemRole = keyof typeof SYSTEM_ROLES;

/** What the system guard puts on the request (req.systemStaff). It has no firm, by design (SA-7-1). */
export type SystemStaffContext = { staffId: string; name: string; email: string; roles: string[]; keys: string[]; authTime: number; via: "local" | "cognito"; sessionId?: string };
export const systemStaffOf = (req: { systemStaff?: SystemStaffContext }): SystemStaffContext => {
  if (!req.systemStaff) return unauthorized("Sign in first: this needs an ExpatReady staff member's session (a bearer token).");
  return req.systemStaff;
};
