// PF-4pw (R1.62 part 2): the staff's routes for one client's portal access, and the client's link check. Keys as the
// requirement's table (service.ts): invite and resend agent/portal:invite; suspend, unsuspend, revoke, end sessions and
// re-invite agent/portal:manage; the access state agent/portal:list. The platform guard answers 403 without the key; a
// person of another firm, a merged-away one or a malformed id is the one 404 (the service).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { PermissionKeys, staffOf, type StaffContext } from "../../identity/keys.ts";
import { PortalSignIn } from "../keys.ts";
import { INVITE_KEY, LIST_KEY, MANAGE_KEY, ClientPortalAccess } from "./service.ts";

type R = { platform?: StaffContext };

@Controller("api/platform/clients/:personId/portal")
export class ClientPortalAccessController {
  constructor(@Inject(ClientPortalAccess) private readonly svc: ClientPortalAccess) {}

  @Get() @PermissionKeys(LIST_KEY)
  state(@Req() r: R, @Param("personId") id: string) { return this.svc.state(staffOf(r), id); }

  @Post("invite") @HttpCode(200) @PermissionKeys(INVITE_KEY)
  invite(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { return this.svc.invite(staffOf(r), id, b); }

  @Post("resend") @HttpCode(200) @PermissionKeys(INVITE_KEY)
  resend(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { return this.svc.resend(staffOf(r), id, b); }

  @Post("reinvite") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  reinvite(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { return this.svc.reinvite(staffOf(r), id, b); }

  @Post("suspend") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  suspend(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { return this.svc.suspend(staffOf(r), id, b); }

  @Post("unsuspend") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  unsuspend(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { return this.svc.unsuspend(staffOf(r), id, b); }

  @Post("revoke") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  revoke(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { return this.svc.revoke(staffOf(r), id, b); }

  @Post("sessions/end") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  endSessions(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { return this.svc.endSessions(staffOf(r), id, b); }
}

/** The client's side: whether an invitation link is live (activation with a password is the next part). */
@Controller("api/portal/invitations")
export class PortalInvitationController {
  constructor(@Inject(ClientPortalAccess) private readonly svc: ClientPortalAccess) {}

  @Get(":firmKey/:token") @PortalSignIn("an invitation link: there is no session yet")
  link(@Param("firmKey") firmKey: string, @Param("token") token: string) { return this.svc.link(firmKey, token); }
}
