// PF-4b routes: the session (platform guard; each declares its access, keys.ts) and the public invitation door (open
// on core.ts's read guard; a 256-bit token is the only key; never cached, never sent on as a referrer).
import { Body, Controller, Delete, Get, Header, HttpCode, Inject, Optional, Param, Post, Put, Query, Req, Res } from "@nestjs/common";
import { z } from "zod";
import { OpenRead } from "../../../core.ts";
import { ConfigRefused, platformConfig, type PlatformEdge } from "../../config/settings.ts";
import { parseInput, strict } from "../../http/input.ts";
import { AnyStaff, PermissionKeys, problem, StaffSignIn, staffOf, type StaffContext } from "../keys.ts";
import { StaffRefresh, type CookieReq, type CookieRes } from "./refresh.ts";
import { PlatformSession } from "./service.ts";
import { PasskeyDoor } from "./passkey-door.ts";
import { SignInDoor } from "./sign-in.ts";
import { SocialDoor, type CookieIn } from "./social-door.ts";

type R = { platform?: StaffContext };
type Rq = { ip?: string; socket?: { remoteAddress?: string }; headers?: Record<string, string | string[] | undefined> };
/** PF-4bs part 2a (concept §2; review M3, break M2): the sign-in doors' address is the X-Forwarded-For hop the one trusted
 *  hop appended; with no header, the socket's. Exported for the check.
 *  PF-8cf part 2 (R1.1): behind CloudFront (PLATFORM_EDGE=cloudfront) the last hop is the CloudFront edge the load balancer
 *  saw, so the person is the second-to-last hop, the one CloudFront appended; a hop the viewer wrote sits further left and
 *  is never read. Trusted only because part 1 locks the load balancer to CloudFront. A single hop (no CloudFront hop) keeps
 *  the last one, the edge-wide and stricter reading. Unset or none: the last hop, as before. */
export const signInAddressOf = (r: Rq, edge: PlatformEdge = edgeOfThisServer()) => {
  const h = r.headers?.["x-forwarded-for"], hops = (Array.isArray(h) ? h.join(",") : h ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const hop = edge === "cloudfront" && hops.length >= 2 ? hops[hops.length - 2] : hops[hops.length - 1];
  return String(hop ?? r.ip ?? r.socket?.remoteAddress ?? "unknown").slice(0, 64);
};
/** This server's PLATFORM_EDGE (the loader's; a server that cannot load it never starts, so the fallback is for checks
 *  that call the door without a configuration). */
const edgeOfThisServer = (): PlatformEdge => { try { return platformConfig().edge; } catch (e) { if (e instanceof ConfigRefused) return "none"; throw e; } };
/** PF-28 part 2a (R1.10): the sign-in code, through the one input rule (an unknown field or a wrong type: 422; no code: 401). */
export const CallbackInput = strict({ code: z.string().optional(), password: z.string().max(1000).optional() });   // PF-4bs part 4: {code, password} sets the first password   // no code is the door's own 401 SIGN_IN_CODE_REFUSED (check_forms_qa53 DOORS: a sign-in door answers its exact status), never a 422   // its length is the service's check: an over-long code is "used or expired" (review m4); the body limit bounds it

@Controller("api/platform")
export class PlatformSessionController {
  /** The sign-in door is optional here so a module of PF-4b's classes alone still starts (the app always registers it). */
  constructor(@Inject(PlatformSession) private readonly s: PlatformSession, @Optional() @Inject(SignInDoor) private readonly door?: SignInDoor,
    @Optional() @Inject(StaffRefresh) private readonly keep?: StaffRefresh) {}
  /** {code}: the stand-in signs in; Cognito answers {step: "set-password", email}. PF-4bs part 4: {code, password} sets the
   *  first password, then the sign-in door's password step answers the set-up step (concept r3 §3). */
  @Post("session/callback") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the sign-in code is the proof: there is no session yet")
  async callback(@Body() b: unknown, @Req() r: Rq) {
    const body = parseInput(CallbackInput, b);
    if (body.password === undefined) return this.s.callback(body.code);
    if (!this.door) return problem(503, "Sign-in not set up", "Staff sign-in is not set up on this server yet.", { code: "SIGN_IN_NOT_SET_UP" });
    const { email } = await this.s.setPassword(body.code, body.password);
    return this.door.password({ email, password: body.password }, signInAddressOf(r));
  }
  @Post("staff/:id/set-password-link") @HttpCode(200) @PermissionKeys("agent/staff:manage")
  setPasswordLink(@Req() r: R, @Param("id") id: string) { return this.s.setPasswordLink(staffOf(r), id); }
  @Post("session/sign-out") @HttpCode(200) @AnyStaff("a person ends their own session")
  async signOut(@Req() r: R, @Res({ passthrough: true }) res: CookieRes) {   // PF-4br: the refresh cookie cleared; Cognito's sign-out
    const out = await this.s.signOut(staffOf(r)); await this.keep?.signedOut(staffOf(r), res); return out;
  }
  @Post("staff/:id/sign-out-everywhere") @HttpCode(200) @PermissionKeys("agent/staff:manage")
  signOutEverywhere(@Req() r: R, @Param("id") id: string) { return this.s.signOutEverywhere(staffOf(r), id); }
  @Post("staff/:id/reset-two-step") @HttpCode(200) @PermissionKeys("agent/staff:manage")
  resetTwoStep(@Req() r: R, @Param("id") id: string) { return this.s.resetTwoStep(staffOf(r), id); }
}

/** PF-4bs part 2a: our own sign-in page's doors (session/sign-in.ts), a controller of their own. */
@Controller("api/platform")
export class PlatformSignInController {
  constructor(@Inject(SignInDoor) private readonly door: SignInDoor, @Optional() @Inject(StaffRefresh) private readonly keep?: StaffRefresh) {}
  @Post("session/sign-in") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the email and password are the proof: there is no session yet")
  signIn(@Body() b: unknown, @Req() r: Rq) { return this.door.password(b, signInAddressOf(r)); }
  @Post("session/sign-in/code") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the sealed attempt and the authenticator code are the proof")
  async signInCode(@Body() b: unknown, @Req() r: Rq, @Res({ passthrough: true }) res: CookieRes) {   // PF-4br: sets the refresh cookie
    const out = await this.door.code(b, signInAddressOf(r)); return this.keep ? this.keep.issue(out, res) : out;
  }
  /** PF-4br part 1 (session/refresh.ts): the HttpOnly cookie and the X-Requested-With header are the proof; no bearer. */
  @Post("session/refresh") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the HttpOnly refresh cookie is the proof: the access token has ended")
  refresh(@Req() r: CookieReq, @Res({ passthrough: true }) res: CookieRes) { return this.keep ? this.keep.refresh(r, res) : problem(503, "Sign-in not set up", "Staying signed in is not set up on this server.", { code: "SIGN_IN_NOT_SET_UP" }); }
  /** PF-4br part 1 (break M1): sign-out with the refresh cookie alone, for a page whose access token has run out. */
  @Post("session/end") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the HttpOnly refresh cookie is the proof: signing out after the access token has ended")
  end(@Req() r: CookieReq, @Res({ passthrough: true }) res: CookieRes) { return this.keep ? this.keep.end(r, res) : problem(503, "Sign-in not set up", "Staying signed in is not set up on this server.", { code: "SIGN_IN_NOT_SET_UP" }); }
}

/** PF-4bp part 3 (R1.5; concept screens/PF-4bp r2.1 §5): passkey sign-in on our page, and adding a passkey in My account ›
 *  Profile (passkey-door.ts). */
@Controller("api/platform")
export class PlatformPasskeyController {
  constructor(@Inject(PasskeyDoor) private readonly door: PasskeyDoor, @Optional() @Inject(StaffRefresh) private readonly keep?: StaffRefresh) {}
  @Post("session/passkey/start") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the email starts a passkey sign-in: there is no session yet")
  start(@Body() b: unknown, @Req() r: Rq) { return this.door.start(b, signInAddressOf(r)); }
  @Post("session/passkey") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the sealed attempt and the passkey's signature are the proof")
  async finish(@Body() b: unknown, @Req() r: Rq, @Res({ passthrough: true }) res: CookieRes) {   // the refresh cookie as the code door's (the stand-in; Cognito in part 4)
    const out = await this.door.finish(b, signInAddressOf(r)); return this.keep ? this.keep.issue(out, res) : out;
  }
  @Post("me/passkeys/start") @HttpCode(200) @Header("Cache-Control", "no-store") @AnyStaff("a person adds a passkey to their own account (step-up inside)")
  addStart(@Req() r: R & Rq) { return this.door.addStart(staffOf(r), bearerOf(r)); }
  @Post("me/passkeys") @HttpCode(201) @Header("Cache-Control", "no-store") @AnyStaff("a person adds a passkey to their own account (step-up inside)")
  add(@Body() b: unknown, @Req() r: R & Rq) { return this.door.add(staffOf(r), bearerOf(r), b); }
  /** PF-4bp part 4 (PR 1): the person's own passkeys (BR-4 runs first), and removing one (step-up inside, BR-3). */
  @Get("me/passkeys") @Header("Cache-Control", "no-store") @AnyStaff("a person lists their own passkeys")
  list(@Req() r: R & Rq) { return this.door.list(staffOf(r), bearerOf(r)); }
  @Delete("me/passkeys/:id") @HttpCode(204) @Header("Cache-Control", "no-store") @AnyStaff("a person removes one of their own passkeys (step-up inside)")
  async remove(@Req() r: R & Rq, @Param("id") id: string) { await this.door.remove(staffOf(r), bearerOf(r), id); }
}
/** SOCIAL-SIGN-IN part b (social-door.ts): Google (and Microsoft per firm) on our sign-in page, through the staff pool's
 *  built-in federation, with our own code kept; and the firm's setting. The browser is sent on by 302 only; no token or
 *  code is ever in an address we write, and the session leaves as the refresh cookie (StaffRefresh.issue). */
type Redirecting = CookieRes & { redirect(status: number, url: string): void };
@Controller("api/platform")
export class PlatformSocialController {
  constructor(@Inject(SocialDoor) private readonly door: SocialDoor, @Optional() @Inject(StaffRefresh) private readonly keep?: StaffRefresh) {}
  @Get("session/social/providers") @Header("Cache-Control", "no-store") @StaffSignIn("which sign-in buttons the page shows: there is no session yet")
  providers() { return this.door.providers(); }
  @Get("session/social/start") @Header("Cache-Control", "no-store") @Header("Referrer-Policy", "no-referrer") @StaffSignIn("a sign-in with Google starts: there is no session yet")
  start(@Query("provider") provider: unknown, @Res() res: Redirecting) { res.redirect(302, this.door.start(provider, res)); }
  @Get("session/social/callback") @Header("Cache-Control", "no-store") @Header("Referrer-Policy", "no-referrer") @StaffSignIn("Cognito's code with the sealed start cookie is the proof")
  async callback(@Req() r: CookieIn, @Res() res: Redirecting) {
    const out = await this.door.callback(r, res);
    if (out.session && this.keep) await this.keep.issue(out.session, res);
    res.redirect(302, out.to);
  }
  @Get("session/social/step") @Header("Cache-Control", "no-store") @StaffSignIn("the sealed social attempt cookie is the proof")
  step(@Req() r: CookieIn) { return this.door.step(r); }
  @Post("session/social/code") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the sealed social attempt cookie and the authenticator code are the proof")
  code(@Req() r: CookieIn, @Body() b: unknown, @Res({ passthrough: true }) res: CookieRes) { return this.door.code(r, b, res); }
  @Post("session/social/link") @HttpCode(200) @Header("Cache-Control", "no-store") @AnyStaff("a signed-in person links Google or Microsoft to their own account (step-up inside; #7588 review I4)")
  link(@Req() r: R, @Body() b: unknown, @Res({ passthrough: true }) res: CookieRes) { return this.door.link(staffOf(r), b, res); }
  @Get("settings/sign-in-providers") @Header("Cache-Control", "no-store") @PermissionKeys("agent/staff:manage")
  settings(@Req() r: R) { return this.door.settings(staffOf(r)); }
  @Put("settings/sign-in-providers") @HttpCode(200) @Header("Cache-Control", "no-store") @PermissionKeys("agent/staff:manage")
  setSettings(@Req() r: R, @Body() b: unknown) { return this.door.setSettings(staffOf(r), b); }
}
/** The request's own bearer token (Cognito registers a passkey with the person's access token, concept F1). */
const bearerOf = (r: Rq) => { const h = r.headers?.authorization, v = Array.isArray(h) ? h[0] : h; return /^Bearer\s+(\S+)$/i.exec(v ?? "")?.[1] ?? ""; };

@OpenRead("the invitation link itself: the token is the only key (PF-4b, BR-4)")
@Controller("api/public/invitations")
export class PublicInvitationController {
  constructor(@Inject(PlatformSession) private readonly s: PlatformSession) {}
  @Get(":token") @Header("Cache-Control", "no-store") @Header("Referrer-Policy", "no-referrer")
  state(@Param("token") token: string) { return this.s.invitationState(token); }
  @Post(":token/accept") @HttpCode(200) @Header("Cache-Control", "no-store") @Header("Referrer-Policy", "no-referrer")
  accept(@Param("token") token: string) { return this.s.accept(token); }
}
