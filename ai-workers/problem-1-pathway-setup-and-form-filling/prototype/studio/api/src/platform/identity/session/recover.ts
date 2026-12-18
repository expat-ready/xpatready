// AG1-RECOVER (R1.5; AG-1-11, AG-1-77, AG-1-78; P-567 (1)): a staff member who forgot their password resets it themselves,
// on two open doors beside the sign-in doors (sign-in.ts):
//   POST /api/platform/session/forgot {email}                  → 200 {sent: true, words}, the same for every email
//   POST /api/platform/session/reset  {email, code, password}  → 200 {reset: true, words}, or 401 RESET_CODE_REFUSED /
//                                                                 422 PASSWORD_RULE / 429 TOO_MANY_TRIES
// * No enumeration (R1.5 BR-5, as the sign-in door's QA-831): the forgot door answers the same status and body for a staff
//   email, an unknown one, a deactivated one and one over its limit, and its time is the same class: the work (who it is,
//   the provider's ForgotPassword, the mail, the audit line) runs after the answer is decided and is never awaited by it;
//   the answer leaves at MIN_FORGOT_MS after it arrived. Only the per-address limit says 429, the same for every email.
// * Cognito makes the code and mails it through our custom sender ("Reset your password", email-sender.ts) from the SES
//   sender sign-up uses; the local stand-in hands the door its code and the door sends it through the same sender's words.
// * The reset door checks the pool's password rule first (the code stays usable), then asks ConfirmForgotPassword for every
//   email alike (break B1: no shortcut for unknown people), then the person (not staff, not active, firm locked: the code's
//   one refusal; their provider call carries a password the pool refuses, so nothing is ever set). On success every session of the person ends: our
//   revocation row (the guard refuses every token signed in at or before it, refreshed ones too: they keep their sign-in
//   time) and the provider's global sign-out (its refresh tokens). Two-step sign-in is not reset here: the next sign-in
//   asks for the password and the authenticator code (only an Owner or Admin resets two-step, service.ts resetTwoStep).
// * No route returns or sets another person's password (AG-1-11): this door sets only the password of the person whose
//   emailed code is given, and no session is the proof (there is none).
// * The password and the code are never logged, stored or answered. Limits (Sample, this task's memory as sign-in.ts):
//   forgot: 10 per address and 3 sent per email per 15 minutes; reset: 25 per address, 5 wrong codes per email.
import { Controller, Header, HttpCode, Inject, Injectable, Optional, Post, Body, Req } from "@nestjs/common";
import { z } from "zod";
import type { MailPort } from "../../../../../ports/mail.ts";
import { Db } from "../../../core.ts";
import { auditEvent } from "../../audit/audit-event.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { parseInput, strict } from "../../http/input.ts";
import { actorWord } from "../audit.ts";
import { problem, StaffSignIn, unauthorized } from "../keys.ts";
import { PlatformClock } from "../port.ts";
import { emailOf } from "../service.ts";
import { handleCustomEmail } from "./email-sender.ts";
import { MAIL_PORT } from "./mail.ts";
import { IDENTITY_ADMIN_PORT, passwordBreaksRule, passwordRule, type IdentityAdminPort } from "./provider.ts";
import { signInAddressOf } from "./routes.ts";
import { SIGN_IN_PORT, SIGN_IN_WORDS, SignInDoor, Tries, WINDOW_MS, type Person } from "./sign-in.ts";

export type RecoverAnswer = { ok: true } | { ok: false; why: "code" | "rule" | "slow" };
/** The provider's side of a forgotten password: Cognito's ForgotPassword and ConfirmForgotPassword (cognito-sign-in.ts),
 *  or the local stand-in's (sign-in.ts LocalSignIn), which hands the door its code to mail (`localCode`). */
export interface RecoverPort {
  forgot(email: string, from?: string): Promise<{ localCode?: string }>;
  confirmForgot(email: string, code: string, password: string, from?: string): Promise<RecoverAnswer>;
}
const isRecover = (p: unknown): p is RecoverPort => typeof (p as RecoverPort)?.forgot === "function" && typeof (p as RecoverPort)?.confirmForgot === "function" && (p as { ready?: boolean }).ready !== false;

export const RECOVER_WORDS = {
  sent: "If this email belongs to a staff member of a firm here, we've sent it a code to reset the password. The code works for 1 hour.",
  code: "That code didn't work. Check the newest email we sent, or ask for a new code.",
  done: "Your password is changed, and you're signed out everywhere. Sign in with your new password and your authenticator code.",
  slow: SIGN_IN_WORDS.slow,
} as const;
/** The least time the forgot door's answer takes (Sample), measured on the real clock, for every email alike. */
export const MIN_FORGOT_MS = 400;
/** The least time a refused reset takes (as the sign-in door's MIN_REFUSAL_MS). */
export const MIN_RESET_REFUSAL_MS = 250;
/** What the reset door sends for a person who may not reset: refused by the pool's policy (no capital, no digit), so the
 *  provider never sets it, and passwordBreaksRule says so too. */
const NEVER_SET = "never-set-for-an-inactive-or-locked-person";
export const RECOVER_LIMITS = { forgotAddress: 10, forgotEmail: 3, resetAddress: 25, resetEmail: 5 } as const;
const settle = async (since: number, ms: number) => { const left = ms - (performance.now() - since); if (left > 0) await new Promise((r) => setTimeout(r, left)); };
export const ForgotInput = strict({ email: z.string().max(320) });
export const ResetInput = strict({ email: z.string().max(320), code: z.string().max(20), password: z.string().max(1000) });
const slow = () => problem(429, "Too many tries", RECOVER_WORDS.slow, { code: "TOO_MANY_TRIES" });
const codeRefused = () => unauthorized(RECOVER_WORDS.code, "RESET_CODE_REFUSED");
const notSetUp = () => problem(503, "Sign-in not set up", "Resetting a password is not set up on this server.", { code: "SIGN_IN_NOT_SET_UP" });
/** An email the door cannot read is the same answer as any other (never a 422 that tells a typo from an unknown person). */
const emailOrNull = (v: string) => { try { return emailOf(v); } catch { return null; } };
/** A provider error thrown before Cognito checked the code (busy, or this server's access refused): the tries are given back. */
const notChecked = (e: unknown) => { const c = (e as { getResponse?: () => { code?: unknown } })?.getResponse?.()?.code; return c === "SIGN_IN_PROVIDER_BUSY" || c === "SIGN_IN_NOT_SET_UP"; };
const nameOf = (e: unknown) => { const c = (e as { getResponse?: () => { code?: unknown } })?.getResponse?.()?.code; return typeof c === "string" ? c : (e as { name?: unknown })?.name === "PrismaClientKnownRequestError" ? "database" : "error"; };

@Injectable()
export class RecoverDoor {
  private readonly forgotByAddress = new Tries(RECOVER_LIMITS.forgotAddress, WINDOW_MS);
  private readonly forgotByEmail = new Tries(RECOVER_LIMITS.forgotEmail, WINDOW_MS);
  private readonly resetByAddress = new Tries(RECOVER_LIMITS.resetAddress, WINDOW_MS);
  private readonly resetByEmail = new Tries(RECOVER_LIMITS.resetEmail, WINDOW_MS);
  /** The forgot door's work still running (tests wait for it with `idle()`; the answer never does). */
  private readonly running = new Set<Promise<void>>();
  constructor(@Inject(SIGN_IN_PORT) private readonly port: unknown, @Inject(SignInDoor) private readonly signIn: SignInDoor, @Inject(Db) private readonly db: Db,
    @Inject(PlatformClock) private readonly clock: PlatformClock, @Inject(MAIL_PORT) private readonly mail: MailPort, @Optional() @Inject(IDENTITY_ADMIN_PORT) private readonly admin?: IdentityAdminPort) {}

  private ready(): RecoverPort { return isRecover(this.port) ? this.port : notSetUp(); }
  /** Tests: resolves when every forgot answered so far has finished its work. */
  async idle() { while (this.running.size) await Promise.allSettled([...this.running]); }

  async forgot(input: unknown, address: string) {
    const since = performance.now(), port = this.ready(), body = parseInput(ForgotInput, input), now = this.clock.now();
    if (!this.forgotByAddress.take(address, now)) { await settle(since, MIN_FORGOT_MS); return slow(); }
    const email = emailOrNull(body.email);
    // Counted before any await; over the per-email limit nothing is sent, and the answer is the same.
    if (email && this.forgotByEmail.take(email, now)) {
      const work = this.issue(port, email, address).catch((e: unknown) => console.warn(`recover: a reset code was not sent (${nameOf(e)})`));
      this.running.add(work); void work.finally(() => this.running.delete(work));
    }
    await settle(since, MIN_FORGOT_MS);
    return { sent: true, words: RECOVER_WORDS.sent };
  }

  /** The forgot door's work, after its answer is decided: a staff member, active, firm not locked → the provider's code. */
  private async issue(port: RecoverPort, email: string, address: string) {
    const p = await this.signIn.person(email);
    if (!p || !p.active || p.locked) return;
    const r = await port.forgot(email, address);
    if (r.localCode) {
      // As the person's firm: the real MailPort writes its outbox row under the walls (PF-12), and this work has no request firm.
      const sent = await withFirm(p.firmId, () => handleCustomEmail({ triggerSource: "CustomEmailSender_ForgotPassword", request: { code: r.localCode, userAttributes: { email } } },
        { decrypt: async (c) => c, mail: this.mail, firmOf: async () => p.firmId }));
      if (!sent.sent) console.warn("recover: the stand-in's reset code was not mailed");
    }
    await this.line(p, "platform.staff.password_reset_asked", "a staff member asked for a code to reset their password", null, null);
  }

  async reset(input: unknown, address: string) {
    const since = performance.now(), port = this.ready(), body = parseInput(ResetInput, input), now = this.clock.now();
    if (!this.resetByAddress.take(address, now)) { await settle(since, MIN_RESET_REFUSAL_MS); return slow(); }
    const email = emailOrNull(body.email);
    const refuse = async (p: Person | null, why: string | null) => { if (p && why) await this.signIn.refusedLine(p, why); await settle(since, MIN_RESET_REFUSAL_MS); return codeRefused(); };
    if (!email) return refuse(null, null);
    // The pool's rule first (no try counted, nothing asked), so the code stays usable for a better password.
    if (passwordBreaksRule(body.password)) { this.resetByAddress.give(address); return passwordRule(); }
    // Over the per-email limit: the same 429 for every email (it is counted for unknown ones too), never "that code didn't
    // work" for a code that was not checked (break B2).
    if (!this.resetByEmail.take(email, now)) { await settle(since, MIN_RESET_REFUSAL_MS); return slow(); }
    const code = body.code.replace(/\s+/g, "");
    const p = await this.signIn.person(email);
    if (!/^\d{6}$/.test(code)) return refuse(p, p ? "reset code refused" : null);
    // break B1: the provider is asked for every email alike (Cognito answers a wrong code for nobody by that email, the app
    // client prevents user-existence errors), so time, attempt limit and a busy provider tell no staff email from another.
    // A person who is not active, or whose firm is locked, never resets here (fresh review, Important 1): the provider is
    // still asked, alike in time, but with a password its policy refuses, so it can never set one; the answer is the code's
    // refusal whatever the provider says.
    const eligible = !!p && p.active && !p.locked;
    let r: RecoverAnswer;
    try { r = await port.confirmForgot(email, code, eligible ? body.password : NEVER_SET, address); }
    catch (e) { if (notChecked(e)) this.resetByEmail.give(email); throw e; }
    if (!eligible && r.ok) throw new Error("recover: the provider accepted a password its policy refuses");
    if (!r.ok && r.why === "rule" && eligible) { this.resetByEmail.give(email); return passwordRule(); }
    if (!r.ok && r.why === "slow") { await settle(since, MIN_RESET_REFUSAL_MS); return slow(); }
    if (!r.ok || !p || !p.active || p.locked) return refuse(p, p ? "reset code refused" : null);
    this.resetByAddress.give(address); this.resetByEmail.give(email);
    const who = await this.endSessions(p);
    // The revocation row already ends every session at our guard; the provider's sign-out ends its refresh tokens too.
    if (who && this.admin) await this.admin.signOutEverywhere(who).catch((e: unknown) => console.warn(`recover: the provider's sign-out after a reset failed (${nameOf(e)}); our revocation ends the sessions`));
    return { reset: true, words: RECOVER_WORDS.done };
  }

  /** One revocation row (at least the person's latest sign-in, read under their row lock, as service.ts endSessions) and
   *  one audit line, in the person's firm. */
  private async endSessions(p: Person) {
    return withFirm(p.firmId, () => this.db.$transaction(async (tx) => {
      await tx.$queryRaw`select id from platform_staff where id = ${p.staffId}::uuid and firm_id = ${p.firmId}::uuid for update`;
      const s = await tx.platformStaff.findFirst({ where: firmScope(p.firmId, { id: p.staffId }), select: { lastSignInAt: true, identitySubject: true, email: true } });
      if (!s) return null;
      await tx.platformSessionRevocation.create({ data: { firmId: p.firmId, staffId: p.staffId, revokedAt: new Date(Math.max(this.clock.now(), s.lastSignInAt?.getTime() ?? 0)), reason: "password-reset" } });
      await auditEvent.record(tx, { firmId: p.firmId, actor: actorWord(p.staffId), action: "platform.staff.password_reset", entity: "platform_staff", entityKey: p.staffId,
        summary: "a staff member reset their own password with an emailed code; their sessions ended", detail: { staffId: p.staffId }, before: null, after: { sessionsEnded: "password-reset" } });
      return { staffId: p.staffId, subject: s.identitySubject, email: s.email };
    }));
  }

  private line(p: Person, action: string, summary: string, before: null, after: null) {
    return withFirm(p.firmId, () => this.db.$transaction((tx) => auditEvent.record(tx, { firmId: p.firmId, actor: actorWord(p.staffId), action, entity: "platform_staff", entityKey: p.staffId, summary, detail: { staffId: p.staffId }, before, after })));
  }
}

type Rq = Parameters<typeof signInAddressOf>[0];
@Controller("api/platform")
export class PlatformRecoverController {
  constructor(@Inject(RecoverDoor) private readonly door: RecoverDoor) {}
  @Post("session/forgot") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the email asks for a reset code: there is no session, and the answer is the same for every email")
  forgot(@Body() b: unknown, @Req() r: Rq) { return this.door.forgot(b, signInAddressOf(r)); }
  @Post("session/reset") @HttpCode(200) @Header("Cache-Control", "no-store") @StaffSignIn("the emailed reset code is the proof: there is no session")
  reset(@Body() b: unknown, @Req() r: Rq) { return this.door.reset(b, signInAddressOf(r)); }
}
