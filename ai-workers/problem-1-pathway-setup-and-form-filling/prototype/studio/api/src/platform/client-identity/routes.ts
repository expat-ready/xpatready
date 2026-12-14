// PF-4p part 1 routes (R1.62, map row 62). Each declares its access (keys.ts); the client guard does the rest. Activation
// by invitation is PF-4pa part 1's (activation.ts); sign-in by password is PF-4pa part 2's (sign-in.ts); the stand-in's
// door below exists only on a local copy.
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { signInAddressOf } from "../identity/session/routes.ts";
import { ClientActivation } from "./activation.ts";
import { EmployerRoster } from "./employer.ts";
import { PortalClient, PortalSignIn, clientOf, type ClientContext } from "./keys.ts";
import { ClientIdentity } from "./service.ts";
import { ClientPasswordSignIn } from "./sign-in.ts";

type R = { portalClient?: ClientContext };
type Rq = Parameters<typeof signInAddressOf>[0];

@Controller("api/portal")
export class PortalController {
  constructor(@Inject(ClientIdentity) private readonly id: ClientIdentity) {}

  /** The local stand-in's sign-in: refused unless PLATFORM_IDENTITY=local (which is refused in test and production). */
  @Post("session/local") @HttpCode(200) @PortalSignIn("the sign-in door: there is no session yet")
  local(@Body() b: unknown) { return this.id.localSignIn(b); }

  @Post("session/end") @HttpCode(200) @PortalClient("a client ends their own sessions")
  end(@Req() r: R) { return this.id.signOut(clientOf(r)); }

  @Get("me") @PortalClient("a client's own account")
  me(@Req() r: R) { return this.id.me(clientOf(r)); }

  @Get("cases") @PortalClient("a client's own cases only")
  cases(@Req() r: R) { return this.id.cases(clientOf(r)); }

  @Get("cases/:id") @PortalClient("one of a client's own cases; any other id is the one 404")
  case(@Req() r: R, @Param("id") id: string) { return this.id.case(clientOf(r), id); }
}

/** CP9-3: the employer's roster read for a seat's account (employer.ts): read-only, roster files only, BR-3's fields only. */
@Controller("api/portal/employer")
export class PortalEmployerController {
  constructor(@Inject(EmployerRoster) private readonly roster: EmployerRoster) {}

  @Get("files") @PortalClient("the files on the rosters of the companies where the account holds an active seat")
  files(@Req() r: R) { return this.roster.files(clientOf(r)); }

  @Get("files/:caseId") @PortalClient("one roster file the account's seat may read; any other id is the one 404")
  file(@Req() r: R, @Param("caseId") caseId: string) { return this.roster.file(clientOf(r), caseId); }
}

/** PF-4pa part 1: the invitation link → a password, the account ACTIVE and a session; every dead link is the one 404. */
@Controller("api/portal/invitations")
export class PortalActivationController {
  constructor(@Inject(ClientActivation) private readonly activation: ClientActivation) {}

  @Post(":firmKey/:token/activate") @HttpCode(200) @Header("Cache-Control", "no-store") @PortalSignIn("an invitation link: there is no session yet")
  activate(@Param("firmKey") firmKey: string, @Param("token") token: string, @Body() b: unknown) { return this.activation.activate(firmKey, token, b); }
}

/** PF-4pa part 2: email and password → a client session; every wrong try is the one 401 SIGN_IN_REFUSED. Never cached
 *  (no-store, as the staff sign-in doors; Copilot on #4759), nor activation's answer, which holds a session too. Its own controller,
 *  as activation's, so a module that mounts only PortalController needs no password port. */
@Controller("api/portal/session")
export class PortalSignInController {
  constructor(@Inject(ClientPasswordSignIn) private readonly signInDoor: ClientPasswordSignIn) {}

  @Post("sign-in") @HttpCode(200) @Header("Cache-Control", "no-store") @PortalSignIn("the password sign-in door: there is no session yet")
  signIn(@Body() b: unknown, @Req() r: Rq) { return this.signInDoor.signIn(b, signInAddressOf(r)); }
}
