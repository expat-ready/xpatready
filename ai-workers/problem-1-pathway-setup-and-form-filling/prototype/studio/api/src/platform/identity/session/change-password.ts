// QA-1420 (BASICS-AUDIT, Major; OWASP ASVS 4.0.3 2.1.5 L1 "Verify users can change their password"; AG-1-67 / SA7-D67 (5):
// "A password change ... ends all of a firm user's ... other sessions"): a signed-in staff member changes their own password.
//   POST /api/platform/me/password {currentPassword, newPassword} (@AnyStaff) → 200 {changed: true, otherSessionsEnded: true}
// The checks, in order, each a 422 on its field in plain words and nothing changed: the current password given; the new one
// given and meeting the sign-up rule (provider.ts PASSWORD_RULE_WORDS, the staff pool's policy); not the current one; not the
// email address. Then 5 tries per person in 15 minutes (Sample, as the client portal's change, CHANGE_LIMIT), then 429
// TOO_MANY_TRIES; a right current password gives its try back. Then, in one transaction holding the firm's row lock
// (PlatformSession.inFirm: the person re-checked active, not signed out, roles unchanged):
//   1. one revocation row 1 ms before this session's sign-in time, reason "password-changed": every older session of the
//      person ends (the guard and the refresh cookie refuse a sign-in time at or before it), this one goes on. A newer
//      session cannot exist while this one lives: a sign-in elsewhere ends this one (AG-1-55), and inFirm refuses it.
//   2. one line `platform.staff.password_changed` on the firm's trail (no password, no token, no email);
//   3. the provider changes the password (PasswordChangePort), last, so its refusal rolls 1 and 2 back:
//      - local stand-in: the current password is checked by the sign-in port itself (LocalSignIn.password, the rule the
//        sign-in page uses), then LocalIdentityAdmin keeps the new one for this process. The stand-in's Sample password keeps
//        working beside it, as it does beside a password set at the callback (sign-in.ts, LocalSignIn; local only).
//      - Cognito: ChangePassword {PreviousPassword, ProposedPassword, AccessToken} with the session's own access token
//        ("Authorize this action with a signed-in user's access token", ChangePasswordCommand.d.ts, SDK 3.1161.0, read 18 Dec
//        2026); never an Admin call. NotAuthorizedException → the current password is wrong (the guard has already checked
//        the token and its revocation, so a token Cognito refuses here is not expected; Cognito's message is never read);
//        InvalidPasswordException or InvalidParameterException → the rule; PasswordHistoryPolicyViolationException → "one
//        you have not used before"; LimitExceededException or TooManyRequestsException → 429 TOO_MANY_TRIES; anything else
//        → provider.ts mapProviderError (busy, not set up, unreachable, provider error). Cognito's other refresh tokens stay
//        live at Cognito, but our refresh refuses them (refresh.ts: a revocation at or after the session's sign-in time).
// An unknown outcome (review r1 Important 1: Cognito timed out, the call was aborted, no HTTP status, or a 5xx; Cognito may
// have changed the password already) fails safe: 503 PASSWORD_CHANGE_UNCONFIRMED in plain words, and in a transaction of its
// own, under the person's row lock, a `password-unconfirmed` revocation at now (or the latest sign-in, if later) that ends
// every session, this one too (so a sign-in racing it cannot outlive it), and one line `platform.staff.password_change_unconfirmed`.
// A refusal Cognito answered with a 4xx changed nothing.
// PASSWORD-CHANGE-COMMIT-FAIL (Lead 21's diff read of #7741): any failure after the provider's change returned (our own
// commit: a constraint, a lost connection, the transaction's limit) takes the same fail-safe path, since the provider has
// the new password while our revocation and line rolled back: every session ends, one `password_change_unconfirmed` line
// (why: commit-failed), and the same 503 PASSWORD_CHANGE_UNCONFIRMED words (the new password is the one that works).
// Breaker B1: a sign-in elsewhere takes only the person's row (service.ts recordSignIn), so the change locks that row too
// (as PlatformSession.endSessions) and reads the newest revocation again under it: a session ended meanwhile → 401
// SESSION_REVOKED, nothing changed. A current password no password can be (over 256 characters, or a space at either end:
// the rule every password was set under) is a wrong one, counted, before the provider is asked (breaker B3).
// A wrong current password writes one `platform.staff.password_change_refused` line (why: wrong current password) in its own
// transaction. No password, token or email on any line, log or answer. Unconfirmed: no counsel.
import { Body, Controller, HttpCode, Header, Inject, Injectable, Post, Req } from "@nestjs/common";
import { ChangePasswordCommand, CognitoIdentityProviderClient, type CognitoIdentityProviderClientConfig } from "@aws-sdk/client-cognito-identity-provider";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { FIELD_ERROR_STATUS, parseInput, strict } from "../../http/input.ts";
import { actorWord, auditStaff } from "../audit.ts";
import { AnyStaff, problem, staffOf, unauthorized, type StaffContext } from "../keys.ts";
import { PlatformClock, type IdentityConfig } from "../port.ts";
import { roomForProvider } from "./firm-lock.ts";
import { COGNITO_DEADLINE_MS, LocalIdentityAdmin, mapProviderError, PASSWORD_RULE_WORDS, passwordBreaksRule } from "./provider.ts";
import { PlatformSession } from "./service.ts";
import { Tries, WINDOW_MS, type SignInPort } from "./sign-in.ts";

export const PASSWORD_CHANGE_PORT = Symbol("PasswordChangePort");
/** Sample, as the client portal's change (client-identity/password.ts CHANGE_LIMIT): tries per person in WINDOW_MS. */
export const CHANGE_TRIES = 5;
/** The words of every refusal and of the answer (the screen shows the field's words on the field). */
export const CHANGE_WORDS = {
  currentNeeded: "Enter your current password.",
  newNeeded: "Enter a new password.",
  currentWrong: "That isn't your current password.",
  same: "Choose a password that is different from your current one.",
  email: "Choose a password that is not your email address.",
  used: "Choose a password you have not used before.",
  tooMany: "Too many tries. Wait 15 minutes and try again.",
  unconfirmed: "We couldn't confirm the change with the sign-in service, so we signed you out everywhere, this device too, to be safe. Sign in again: try your new password first; if it is refused, use your current one.",
  rule: PASSWORD_RULE_WORDS,
} as const;
const fieldError = (field: "currentPassword" | "newPassword", words: string, code = "INVALID"): never =>
  problem(FIELD_ERROR_STATUS, "Check the details", `One field needs a change: ${field}: ${words} Nothing was saved.`, { code, fields: { [field]: words } });
export const currentWrong = (): never => fieldError("currentPassword", CHANGE_WORDS.currentWrong, "CURRENT_PASSWORD_WRONG");
export const ruleBroken = (): never => fieldError("newPassword", CHANGE_WORDS.rule, "PASSWORD_RULE");
export const unconfirmed = (): never => problem(503, "Change not confirmed", CHANGE_WORDS.unconfirmed, { code: "PASSWORD_CHANGE_UNCONFIRMED" });
const tooMany = (): never => problem(429, "Too many tries", CHANGE_WORDS.tooMany, { code: "TOO_MANY_TRIES" });
/** A blank-insensitive, case-insensitive form, for "not your email address" (as the portal's loosePassword). */
const loose = (v: string) => v.normalize("NFC").replace(/[\s\p{Cf}]/gu, "").toLowerCase();

/** Who changes their password: our staff id and firm, the email the provider knows them by, and the session's bearer token
 *  (Cognito: the person's access token). */
export type Changer = { staffId: string; firmId: string; firmKey: string; email: string; token: string };
export interface PasswordChangePort {
  readonly via: "local" | "cognito" | "none";
  /** Changes the person's password when `current` is theirs; else throws 422 CURRENT_PASSWORD_WRONG (and the other refusals
   *  above). The caller has checked the rule already. */
  change(who: Changer, current: string, next: string): Promise<void>;
}

/** The local stand-in: the sign-in port checks the current password exactly as the sign-in page does. */
export class LocalPasswordChange implements PasswordChangePort {
  readonly via = "local" as const;
  constructor(private readonly signIn: SignInPort, private readonly admin: LocalIdentityAdmin) {}
  async change(who: Changer, current: string, next: string) {
    const said = await this.signIn.password(who.email, current, { staffId: who.staffId, firmId: who.firmId, firmKey: who.firmKey, active: true, locked: false });
    if (!said.ok) return currentWrong();
    this.admin.changePassword(who.email, next);
  }
}

/** No provider for staff passwords on this server (identity neither local nor a configured Cognito pool). */
export class NotSetUpPasswordChange implements PasswordChangePort {
  readonly via = "none" as const;
  async change(): Promise<void> { return problem(503, "Not set up", "Staff sign-in is not set up on this server, so passwords cannot be changed here.", { code: "SIGN_IN_NOT_SET_UP" }); }
}

export type CognitoChangeOptions = {
  /** Tests and lanes: the SDK's request handler with recorded answers (never the network), and made-up keys. */
  requestHandler?: CognitoIdentityProviderClientConfig["requestHandler"];
  credentials?: CognitoIdentityProviderClientConfig["credentials"];
  deadlineMs?: number;
};
/** Error names a log line may print as they are; any other prints as "OtherError" (a name is provider text). */
const KNOWN = new Set(["NotAuthorizedException", "InvalidPasswordException", "InvalidParameterException", "PasswordHistoryPolicyViolationException", "LimitExceededException",
  "TooManyRequestsException", "PasswordResetRequiredException", "UserNotFoundException", "UserNotConfirmedException", "ForbiddenException", "InternalErrorException",
  "ResourceNotFoundException", "OperationNotEnabledException", "TimeoutError", "AbortError"]);

/** Cognito: ChangePassword with the person's own access token (no Admin call, no AWS credentials needed by the call). */
export class CognitoPasswordChange implements PasswordChangePort {
  readonly via = "cognito" as const;
  private readonly client: Pick<CognitoIdentityProviderClient, "send">;
  private readonly deadlineMs: number;
  constructor(_config: IdentityConfig["cognito"], o: CognitoChangeOptions = {}) {
    this.deadlineMs = o.deadlineMs ?? COGNITO_DEADLINE_MS;
    this.client = new CognitoIdentityProviderClient({ region: "ca-central-1", maxAttempts: 1, ...(o.credentials ? { credentials: o.credentials } : {}),
      requestHandler: o.requestHandler ?? { requestTimeout: this.deadlineMs, connectionTimeout: 1_000 } });
  }
  async change(who: Changer, current: string, next: string) {
    const signal = AbortSignal.timeout(this.deadlineMs);
    try {
      await this.client.send(new ChangePasswordCommand({ PreviousPassword: current, ProposedPassword: next, AccessToken: who.token }), { abortSignal: signal });
    } catch (e) {
      const err = e as { name?: unknown; $metadata?: { httpStatusCode?: number } }, raw = typeof err?.name === "string" ? err.name : "";
      const name = KNOWN.has(raw) ? raw : signal.aborted ? "AbortError" : "OtherError", status = err?.$metadata?.httpStatusCode;
      if (name === "NotAuthorizedException") return currentWrong();
      if (name === "InvalidPasswordException" || name === "InvalidParameterException") return ruleBroken();
      if (name === "PasswordHistoryPolicyViolationException") return fieldError("newPassword", CHANGE_WORDS.used, "PASSWORD_USED_BEFORE");
      if (name === "LimitExceededException" || name === "TooManyRequestsException") return tooMany();
      if (name === "AbortError" || name === "TimeoutError" || !status || status < 300 || status >= 500) {   // review r2 Nit 6: a 2xx the SDK could not read changed it too
        console.warn(`password-change: Cognito ChangePassword outcome unknown (${name}${status ? ` ${status}` : ""})`);
        return unconfirmed();
      }
      console.warn(`password-change: Cognito ChangePassword refused (${name}${status ? ` ${status}` : ""})`);
      return mapProviderError(name, status);
    }
  }
}

const ChangeInput = strict({ currentPassword: z.string().max(1000).optional(), newPassword: z.string().max(1000).optional() });
const codeOf = (e: unknown) => (e as { getResponse?: () => { code?: unknown } })?.getResponse?.()?.code;

@Injectable()
export class StaffPasswordChange {
  private readonly tries = new Tries(CHANGE_TRIES, WINDOW_MS);
  constructor(@Inject(Db) private readonly db: Db, @Inject(PASSWORD_CHANGE_PORT) private readonly port: PasswordChangePort,
    @Inject(PlatformSession) private readonly session: PlatformSession, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  /** Breaker B1: the person's row lock (a sign-in elsewhere takes it, service.ts recordSignIn), then the newest revocation
   *  read again under it: a session ended meanwhile is refused, nothing changed. */
  private async lockPerson(tx: Prisma.TransactionClient, actor: StaffContext) {
    await tx.$queryRaw`select id from platform_staff where id = ${actor.staffId}::uuid and firm_id = ${firmScope(actor.firmId).firmId}::uuid for update`;
    const rev = await tx.platformSessionRevocation.findFirst({ where: firmScope(actor.firmId, { staffId: actor.staffId }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } });
    if (rev && actor.authTime * 1000 <= rev.revokedAt.getTime()) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
  }

  async change(actor: StaffContext, token: string, input: unknown) {
    const body = parseInput(ChangeInput, input), current = body.currentPassword ?? "", next = body.newPassword ?? "";
    if (!current) return fieldError("currentPassword", CHANGE_WORDS.currentNeeded);
    if (!next) return fieldError("newPassword", CHANGE_WORDS.newNeeded);
    if (passwordBreaksRule(next)) return ruleBroken();
    if (next.normalize("NFC") === current.normalize("NFC")) return fieldError("newPassword", CHANGE_WORDS.same);
    if (!this.tries.take(actor.staffId, this.clock.now())) return tooMany();
    let changed = false;   // the provider took the new password: from here on, a failure is the fail-safe path
    try {
      await this.session.inFirm(actor, async (tx) => {
        const me = await tx.platformStaff.findFirst({ where: firmScope(actor.firmId, { id: actor.staffId }), select: { email: true } });
        if (!me) return unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
        if (loose(next) === loose(me.email)) return fieldError("newPassword", CHANGE_WORDS.email);
        await this.lockPerson(tx, actor);   // breaker B1: a sign-in elsewhere that committed meanwhile is seen here
        if (current.length > 256 || current.trim() !== current) return currentWrong();   // breaker B3
        await tx.platformSessionRevocation.create({ data: { firmId: actor.firmId, staffId: actor.staffId, revokedAt: new Date(Math.round(actor.authTime * 1000) - 1), reason: "password-changed" } });
        await auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.staff.password_changed", entityKey: actor.staffId,
          summary: "a staff member changed their own password; their other sessions were ended", detail: { staffId: actor.staffId, via: this.port.via },
          before: null, after: { sessionsEnded: "password-changed" } });   // never a field named like a password (ports/audit.ts SECRET_FIELD)
        roomForProvider(tx);
        await this.port.change({ staffId: actor.staffId, firmId: actor.firmId, firmKey: actor.firmKey, email: me.email, token }, current, next);
        changed = true;
      });
    } catch (e) {
      const code = codeOf(e);
      if (code === "CURRENT_PASSWORD_WRONG") {
        await withFirm(actor.firmId, () => this.db.$transaction((tx) => auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId),
          action: "platform.staff.password_change_refused", entityKey: actor.staffId, summary: "a staff member's password change was refused (wrong current password)",
          detail: { staffId: actor.staffId, why: "wrong current password" }, before: null, after: null })));
      } else if (code === "PASSWORD_CHANGE_UNCONFIRMED" || changed) {
        const why = code === "PASSWORD_CHANGE_UNCONFIRMED" ? "provider outcome unknown" : "commit-failed";
        if (why === "commit-failed") console.warn("password-change: the provider changed the password, then our commit failed; every session is ended");
        // Fail safe (review r1 I1): the password may have changed, so the other sessions end all the same, with one line.
        // Breaker r2 N2: its own longer waits (Prisma's 5 s default lost it to a sign-in holding the row), the try given back either way.
        try { await withFirm(actor.firmId, () => this.db.$transaction(async (tx) => {
          await tx.$executeRaw`set local lock_timeout = '15s'`;
          await tx.$queryRaw`select id from platform_staff where id = ${actor.staffId}::uuid and firm_id = ${firmScope(actor.firmId).firmId}::uuid for update`;
          const last = (await tx.platformStaff.findFirst({ where: firmScope(actor.firmId, { id: actor.staffId }), select: { lastSignInAt: true } }))?.lastSignInAt?.getTime() ?? 0;
          await tx.platformSessionRevocation.create({ data: { firmId: actor.firmId, staffId: actor.staffId, revokedAt: new Date(Math.max(this.clock.now(), last, Math.round(actor.authTime * 1000))), reason: "password-unconfirmed" } });
          await auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.staff.password_change_unconfirmed", entityKey: actor.staffId,
            summary: why === "commit-failed" ? "a staff member's password was changed by the sign-in service but our record of it failed; every session of theirs was ended to be safe"
              : "a staff member's password change could not be confirmed by the sign-in service; every session of theirs was ended to be safe",
            detail: { staffId: actor.staffId, via: this.port.via, ...(why === "commit-failed" ? { why } : {}) },
            before: null, after: { sessionsEnded: "password-unconfirmed" } });
        }, { maxWait: 10_000, timeout: 20_000 })); }
        finally { this.tries.give(actor.staffId); }
        if (why === "commit-failed") return unconfirmed();   // never the raw database error: the person is told what happened
      } else this.tries.give(actor.staffId);   // not a wrong password (busy, a rule, the session ended): the try is given back
      throw e;
    }
    this.tries.give(actor.staffId);
    return { changed: true, otherSessionsEnded: true };
  }
}

/** The request's own bearer token (Cognito: the person's access token, which ChangePassword needs). */
type Rq = { platform?: StaffContext; headers?: Record<string, string | string[] | undefined> };
const bearerOf = (r: Rq) => { const h = r.headers?.authorization, v = Array.isArray(h) ? h[0] : h; return /^Bearer\s+(\S+)$/i.exec(v ?? "")?.[1] ?? ""; };

@Controller("api/platform")
export class PlatformPasswordController {
  constructor(@Inject(StaffPasswordChange) private readonly change: StaffPasswordChange) {}
  @Post("me/password") @HttpCode(200) @Header("Cache-Control", "no-store") @AnyStaff("a person changes their own password (needs the current one)")
  post(@Req() r: Rq, @Body() b: unknown) { return this.change.change(staffOf(r), bearerOf(r), b); }
}
