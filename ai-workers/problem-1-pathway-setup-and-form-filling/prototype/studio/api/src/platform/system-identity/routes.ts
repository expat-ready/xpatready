// PF-4s part 1 routes: our own staff's sign-in door (the local stand-in only) and who-am-I. Each declares its access
// (keys.ts); the system guard does the rest. Part 2: staff access (SA-7-4 to SA-7-31; staff.ts), each a step-up change.
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Optional, Post, Put, Query, Req } from "@nestjs/common";
import { AnySystemStaff, SystemChange, SystemKeys, SystemReason, SystemSignIn, SystemStepUp, systemStaffOf, type SystemStaffContext } from "./keys.ts";
import { SystemIdentity } from "./service.ts";
import { ReasonBody, ResetMfaBody, SystemStaffAccess, type CallLine } from "./staff.ts";
import { StaffInvites } from "./invites.ts";
import { problem } from "../identity/keys.ts";
import { NoFirmData } from "../audit/access/declare.ts";
import { signInAddressOf } from "../identity/session/routes.ts";
import { SystemCognitoDoor } from "./cognito-door.ts";

type Rq = { ip?: string; socket?: { remoteAddress?: string } };
type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine; headers: Record<string, string | string[] | undefined> };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("PF-4s: a change route without its guard line"); return r.systemLine; };
const MANAGE = "system/platform-user:manage", REMOVE = "system/platform-user:remove", LIST = "system/platform-user:list";
const deviceOf = (r: R) => { const ua = r.headers["user-agent"]; return typeof ua === "string" && ua.trim() ? ua.trim().slice(0, 300) : null; };

/** SA7-AUTH-STG1: no Cognito door wired in (the routes hand the body straight to it, so PF-28's scan follows the parse). */
const cognitoOff = (): never => problem(404, "Not available", "Sign-in with a password is not switched on for ExpatReady staff on this server (PLATFORM_SYSTEM_IDENTITY=cognito).", { code: "COGNITO_SIGN_IN_OFF" });

@Controller("api/system")
export class SystemIdentityController {
  constructor(@Inject(SystemIdentity) private readonly id: SystemIdentity, @Optional() @Inject(SystemCognitoDoor) private readonly cognito?: SystemCognitoDoor) {}

  /** SA7-AUTH-STG1: which sign-in the console card shows (cognito, stand-in or none). */
  @Get("session/door") @SystemSignIn("which sign-in door this server has: there is no session yet")
  door() { return this.cognito?.door() ?? { door: "none" as const }; }

  /** SA7-AUTH-STG1: the password step on our staff's own Cognito pool (cognito-door.ts): 404 unless PLATFORM_SYSTEM_IDENTITY=cognito. */
  @Post("session/cognito") @HttpCode(200) @Header("Cache-Control", "no-store") @SystemSignIn("the sign-in door: there is no session yet")
  cognitoPassword(@Req() r: R & Rq, @Body() b: unknown) { if (!this.cognito) return cognitoOff(); return this.cognito.password(b, { address: signInAddressOf(r), device: deviceOf(r) }); }

  /** SA7-AUTH-STG1: the code step (and the first-time authenticator set-up's code), the sealed attempt in the body. */
  @Post("session/cognito/code") @HttpCode(200) @Header("Cache-Control", "no-store") @SystemSignIn("the sign-in door: there is no session yet")
  cognitoCode(@Req() r: R & Rq, @Body() b: unknown) { if (!this.cognito) return cognitoOff(); return this.cognito.code(b, { address: signInAddressOf(r), device: deviceOf(r) }); }


  /** The local stand-in's sign-in: 404 unless PLATFORM_SYSTEM_IDENTITY=local (refused in test and production). */
  @Post("session/local") @HttpCode(200) @SystemSignIn("the sign-in door: there is no session yet")
  local(@Req() r: R, @Body() b: unknown) { const ua = r.headers["user-agent"]; return this.id.localSignIn(b, { device: typeof ua === "string" && ua.trim() ? ua.trim().slice(0, 300) : null }); }

  /** Who am I: the person, their roles and their system/* keys. */
  @Get("me") @AnySystemStaff("a person's own identity") @NoFirmData("their own identity")
  me(@Req() r: R) { return this.id.me(systemStaffOf(r)); }
}

@Controller("api/system/staff")
export class SystemStaffController {
  constructor(@Inject(SystemStaffAccess) private readonly s: SystemStaffAccess, @Optional() @Inject(StaffInvites) private readonly links?: StaffInvites) {}

  /** PF-117 (SA-7-15): the staff list, filtered by status, role and country; ?showDeactivated=true shows Deactivated. */
  @Get() @SystemKeys(LIST) @NoFirmData("our own staff\'s access")
  list(@Query() q: unknown) {
    if (!this.links) problem(503, "Not set up", "The staff list is not set up on this server.", { code: "INVITES_NOT_SET_UP" });
    return this.links.list(q);   // invites.ts parses the query (ListQuery); a plain this.links call so PF-28's follower reaches it
  }

  @Post() @SystemKeys(MANAGE) @SystemStepUp() @SystemChange() @NoFirmData("our own staff\'s access")
  invite(@Req() r: R, @Body() b: unknown) { return this.s.invite(systemStaffOf(r), lineOf(r), b); }

  @Put(":id/roles") @SystemKeys(MANAGE) @SystemStepUp() @SystemChange() @NoFirmData("our own staff\'s access")
  roles(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.changeRoles(systemStaffOf(r), lineOf(r), id, b); }

  // PF-117 part 2 (review r1 N2): it changes no firm's data; it reads the names of the firms the person manages and writes
  // each one's fallback line (and a support session's end line) on that firm's trail in its own transaction.
  @Post(":id/deactivate") @HttpCode(200) @SystemKeys(REMOVE) @SystemStepUp() @SystemReason(ReasonBody) @SystemChange() @NoFirmData("our own staff\'s access, with each managed firm's own fallback line")
  deactivate(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.deactivate(systemStaffOf(r), lineOf(r), id, b); }

  @Post(":id/reactivate") @HttpCode(200) @SystemKeys(MANAGE) @SystemStepUp() @SystemChange() @NoFirmData("our own staff\'s access")
  reactivate(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.reactivate(systemStaffOf(r), lineOf(r), id, b); }

  @Post(":id/end-sessions") @HttpCode(200) @SystemKeys(REMOVE) @SystemStepUp() @SystemChange() @NoFirmData("our own staff\'s access")
  endSessions(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.endAllSessions(systemStaffOf(r), lineOf(r), id, b); }

  /** PF-117 (SA-7-6): a fresh link; the earlier one is voided. */
  @Post(":id/resend-invite") @HttpCode(200) @SystemKeys(MANAGE) @SystemStepUp() @SystemChange() @NoFirmData("our own staff\'s access")
  resend(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.resend(systemStaffOf(r), lineOf(r), id, b); }

  /** PF-117 (SA-7-6): the pending invite cancelled. */
  @Post(":id/cancel-invite") @HttpCode(200) @SystemKeys(MANAGE) @SystemStepUp() @SystemChange() @NoFirmData("our own staff\'s access")
  cancelInvite(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.cancelInvite(systemStaffOf(r), lineOf(r), id, b); }

  @Post(":id/reset-mfa") @HttpCode(200) @SystemKeys(MANAGE) @SystemStepUp() @SystemReason(ResetMfaBody) @SystemChange() @NoFirmData("our own staff\'s access")
  resetMfa(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.resetMfa(systemStaffOf(r), lineOf(r), id, b); }
}

/** PF-117 (SA-7-5): the invite link's own door, before any session: what the link is for, and setting the password and
 *  the second step. The token travels in the body, never the path (paths reach logs). */
@Controller("api/system/invites")
export class SystemInviteController {
  constructor(@Inject(StaffInvites) private readonly links: StaffInvites) {}

  @Post("look") @HttpCode(200) @SystemSignIn("the invite link: there is no session yet")
  look(@Body() b: unknown) { return this.links.look(b); }

  @Post("accept") @HttpCode(200) @SystemSignIn("the invite link: there is no session yet")
  accept(@Req() r: R, @Body() b: unknown) { return this.links.accept(b, { device: deviceOf(r) }); }
}
