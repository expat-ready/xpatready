// CP1-PASSWORD (GJ10; CR-644; ids CP-1-9, CP-1-14, CP-1-76, CP-1-96): a client's forgotten password, a change of password and
// sign-out of all devices (the last is PF-4p's POST /api/portal/session/end, which already ends every session of the account).
//   POST /api/portal/password/forgot {firmKey, email} (@PortalSignIn) → always 202 and the same words, whether or not an
//     account exists (OWASP Forgot Password cheat sheet: "Return a consistent message for both existent and non-existent
//     accounts"; read 12 Dec 2026). Only for an ACTIVE account of a live person in an open firm: a link
//     /portal/<firm key>/reset/<token> goes by email through MessagePort (32 random bytes, base64url; only its SHA-256 kept;
//     30 minutes, Sample; once), the account's earlier live links are voided, one line `platform.client.password_reset_requested`.
//     An unknown firm or email, a paused, closed or not-yet-active account and a try over the limit (Sample: 5 per email and
//     address in 15 minutes, as the sign-in door's) send nothing and write no line. Never sooner than FORGOT_MIN_MS.
//   GET  /api/portal/password/reset/:firmKey/:token (@PortalSignIn) → {firmKey, expiresAt} for a live link; else the one 404.
//   POST /api/portal/password/reset/:firmKey/:token {password} (@PortalSignIn) → the new password (activation's rules), the link
//     used, the account's other live links voided, EVERY session ended (sessions_ended_at), one line
//     `platform.client.password_reset`; no session is handed out: the client signs in with the new password (OWASP: "Don't
//     automatically log the user in"). Every dead link (unknown, another firm's key, used, voided, expired, the account not
//     ACTIVE, the person merged away) is the one 404 RESET_LINK_DEAD.
//   POST /api/portal/password/change {currentPassword, newPassword} (@PortalClient) → a wrong current password is a 422 on
//     `currentPassword` and one line `platform.client.password_change_refused`; 5 wrong tries per account in 15 minutes (Sample)
//     then 429. The right one: the new password, every session ended, one line `platform.client.password_changed`, and a fresh
//     session for this device only (its sign-in time after the ending), so every other device is signed out.
// Local adapter only (ClientCredentialPort's local one); with sign-in not local each door answers SIGN_IN_NOT_SET_UP and writes
// nothing (the forgot door still answers its same 202). No password, token or email on any line, log or answer.
// Unconfirmed: no counsel.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Body, Controller, Get, Header, HttpCode, Inject, Injectable, Param, Post, Req } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { MessagePort, SendResult } from "../../../../ports/messages.ts";
import { Db } from "../../core.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { publicBaseUrl } from "../branding/image-setting.ts";
import { enterFirm, firmScope, withFirm } from "../firm-scope.ts";
import { FIELD_ERROR_STATUS, parseInput, strict } from "../http/input.ts";
import { problem } from "../identity/keys.ts";
import { PlatformClock, type IdentityPort } from "../identity/port.ts";
import { signInAddressOf } from "../identity/session/routes.ts";
import { Tries, WINDOW_MS } from "../identity/session/sign-in.ts";
import { NewPassword, loosePassword } from "./activation.ts";
import { CLIENT_CREDENTIAL_PORT, type ClientCredentialPort, type Prepared } from "./credential.ts";
import { PortalClient, PortalSignIn, clientActorWord, clientOf, type ClientContext } from "./keys.ts";
import { CLIENT_LOCAL_TTL_SECONDS, ClientLocalIdentity } from "./local.ts";
import { CLIENT_IDENTITY_PORT, clientEmailOf } from "./service.ts";

type Tx = Prisma.TransactionClient;
/** Bound useExisting MESSAGE_PORT (features/platform-client-password.ts). */
export const PORTAL_PASSWORD_MESSAGES = Symbol.for("platform.PortalPasswordMessages");
/** Sample: a forgot-password link works for 30 minutes, once (OWASP: tokens should "expire after an appropriate period"). */
export const RESET_MINUTES = 30;
/** Sample, as the sign-in door's per email and address. */
export const FORGOT_LIMIT = 5, CHANGE_LIMIT = 5;
/** The least time the forgot door's answer takes (Sample), on the real clock, so a known email takes as long as an unknown one. */
export const FORGOT_MIN_MS = 400;
export const FORGOT_SENT = "If an account uses that email, we've sent it a link to choose a new password. The link works for 30 minutes. Check your inbox and spam folder.";
export const RESET_DEAD = "This link no longer works. Ask for a new one from the sign-in page.";
export const CURRENT_WRONG = "That isn't your current password.";
export const TOO_MANY = "Too many tries. Wait 15 minutes and try again.";
const FIRM_CLOSED = "This firm's portal is closed. Sign-in is no longer possible.";
const NOT_SET_UP = () => problem(401, "Sign in again", "Client sign-in is not set up on this server yet.", { code: "SIGN_IN_NOT_SET_UP" });
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ACCEPTED: ReadonlySet<SendResult["state"]> = new Set(["QUEUED", "SENT", "DELIVERED"]);
export const resetHashOf = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
const dead = (): never => problem(404, "Link not working", RESET_DEAD, { code: "RESET_LINK_DEAD" });
const notEmail = (): never => problem(FIELD_ERROR_STATUS, "Check the details", "One field needs a change: password: Choose a password that is not your email address. Nothing was saved.", { code: "INVALID", fields: { password: "Choose a password that is not your email address." } });

export const ForgotBody = strict({ firmKey: z.string().max(100), email: z.string().max(320) });
export const ResetBody = strict({ password: NewPassword });
export const ChangeBody = strict({ currentPassword: z.string().max(1000), newPassword: NewPassword });

function words(firmName: string, link: string) {
  return { subject: `Choose a new password for your ${firmName} portal`, text: `Hello,\n\nSomeone asked to reset the password of your client portal at ${firmName}.\n\nOpen this link to choose a new password (it works once, for ${RESET_MINUTES} minutes):\n${link}\n\nIf you did not ask, you can ignore this email: your password stays as it is.` };
}
type Account = { id: string; firmId: string; personId: string; email: string };
type Live = { resetId: string; account: Account; expiresAt: Date };

@Injectable()
export class ClientPassword {
  private readonly forgotTries = new Tries(FORGOT_LIMIT, WINDOW_MS);
  private readonly changeTries = new Tries(CHANGE_LIMIT, WINDOW_MS);
  constructor(@Inject(Db) private readonly db: Db, @Inject(CLIENT_IDENTITY_PORT) private readonly port: IdentityPort,
    @Inject(CLIENT_CREDENTIAL_PORT) private readonly credential: ClientCredentialPort, @Inject(PlatformClock) private readonly clock: PlatformClock,
    @Inject(PORTAL_PASSWORD_MESSAGES) private readonly messages: MessagePort<Tx>) {}

  /** The forgot door: the same 202 and words for every input that parses. */
  async forgot(input: unknown, address: string) {
    const since = performance.now();
    const body = parseInput(ForgotBody, input);
    if (!body.email.trim()) return problem(FIELD_ERROR_STATUS, "Check the details", "One field needs a change: email: Enter your email address.", { code: "INVALID", fields: { email: "Enter your email address." } });
    const email = clientEmailOf(body.email);
    // Counted before any await, so parallel tries cannot slip past it.
    const allowed = this.forgotTries.take(`${email}\u0000${address}`, this.clock.now());
    let queued: { firmId: string; outboxId: string } | null = null;
    if (allowed && body.firmKey && this.credential.via === "local" && this.port instanceof ClientLocalIdentity) {
      const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${body.firmKey}) as f`)[0]?.f;
      if (firmId) queued = await withFirm(firmId, () => this.sendLink(firmId, email));
    }
    const left = FORGOT_MIN_MS - (performance.now() - since);
    if (left > 0) await new Promise((r) => setTimeout(r, left));
    if (queued) void this.messages.dispatch(queued.firmId, [queued.outboxId]).catch(() => undefined);   // a lost dispatch is the outbox sweep's
    return { sent: true, message: FORGOT_SENT };
  }

  private async sendLink(firmId: string, email: string): Promise<{ firmId: string; outboxId: string } | null> {
    enterFirm(firmId);   // PF-12: the rest runs as this firm
    const firm = await this.db.platformFirm.findUnique({ where: { id: firmId }, select: { key: true, status: true, operatingName: true } });
    if (!firm || firm.status === "DELETED") return null;
    const a = await this.db.platClientAccount.findFirst({ where: firmScope(firmId, { email, status: "ACTIVE" }), select: { id: true, firmId: true, personId: true, email: true } });
    if (!a) return null;
    return this.db.$transaction(async (tx) => {
      // One writer per person, as PF-4pw's invitations: a suspend or revoke at the same moment waits.
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firmId}:${a.personId}`}))`;
      const [row] = await tx.$queryRaw<{ status: string }[]>`select status::text as status from platform_client_account where id = ${a.id}::uuid and firm_id = ${firmId}::uuid for update`;
      const [person] = await tx.$queryRaw<{ live: boolean }[]>`select merged_into_id is null as live from fo_person where id = ${a.personId}::uuid and firm_id = ${firmId}::uuid for share`;
      if (row?.status !== "ACTIVE" || !person?.live) return null;
      const token = randomBytes(32).toString("base64url"), resetId = randomUUID(), now = this.clock.now();
      const link = `${publicBaseUrl().replace(/\/+$/, "")}/portal/${encodeURIComponent(firm.key)}/reset/${token}`;
      const sent = await this.messages.send(tx, { firmId, person: { kind: "FO_PERSON", id: a.personId }, channel: "EMAIL", class: "TRANSACTIONAL", address: a.email,
        content: words(Array.from(firm.operatingName ?? "your firm").slice(0, 90).join(""), link), idempotencyKey: `portal-password-reset:${resetId}` });
      if (!ACCEPTED.has(sent.state)) {
        await this.line(tx, a, "platform.client.password_reset_not_sent", "a client's forgot-password link was not sent (the address cannot receive email now)", { outboxId: sent.outboxId, gate: sent.reason ?? sent.state }, null, null);
        return null;
      }
      const voided = await tx.platClientPasswordReset.updateMany({ where: firmScope(firmId, { accountId: a.id, usedAt: null, voidedAt: null }), data: { voidedAt: new Date(now) } });
      await tx.platClientPasswordReset.create({ data: { id: resetId, firmId, accountId: a.id, tokenHash: resetHashOf(token), expiresAt: new Date(now + RESET_MINUTES * 60_000), createdAt: new Date(now) } });
      await this.line(tx, a, "platform.client.password_reset_requested", "a client asked for a link to choose a new password; it was sent", { resetId, outboxId: sent.outboxId, otherLinksVoided: String(voided.count) }, null, null);
      return sent.state === "QUEUED" ? { firmId, outboxId: sent.outboxId } : null;
    });
  }

  /** The link check: a live link → its firm key and expiry; anything else the one 404. */
  async check(firmKey: string, token: string) {
    return this.inLinkFirm(firmKey, token, async (firmId, firm, hash) => {
      const live = await this.liveLink(this.db, firmId, hash);
      return live ? { firmKey: firm.key, expiresAt: live.expiresAt.toISOString() } : dead();
    });
  }

  /** The reset: the new password, every session ended, the link used; no session handed out. */
  async reset(firmKey: string, token: string, input: unknown) {
    if (this.credential.via !== "local") return NOT_SET_UP();
    return this.inLinkFirm(firmKey, token, async (firmId, _firm, hash) => {
      const live = await this.liveLink(this.db, firmId, hash);
      if (!live) return dead();
      const body = parseInput(ResetBody, input);
      if (loosePassword(body.password) === loosePassword(live.account.email)) return notEmail();
      const prepared: Prepared | undefined = this.credential.prepare ? await this.credential.prepare(body.password) : undefined;
      const done = await this.db.$transaction(async (tx) => {
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firmId}:${live.account.personId}`}))`;
        const [row] = await tx.$queryRaw<{ id: string }[]>`select id from platform_client_password_reset where id = ${live.resetId}::uuid and firm_id = ${firmId}::uuid for update`;
        const again = row && (await this.liveLink(tx, firmId, hash));
        if (!again || again.resetId !== live.resetId) return false;
        const [acct] = await tx.$queryRaw<{ last: Date | null; ended: Date | null; status: string }[]>`select last_sign_in_at as last, sessions_ended_at as ended, status::text as status from platform_client_account where id = ${live.account.id}::uuid and firm_id = ${firmId}::uuid for update`;
        if (acct?.status !== "ACTIVE") return false;
        const now = this.clock.now();
        // At or after the newest sign-in, so a session that started in this same millisecond ends too (as sign-out does).
        const ended = new Date(Math.max(now, acct.last?.getTime() ?? 0, acct.ended?.getTime() ?? 0));
        await this.credential.setPassword(tx, { firmId, accountId: live.account.id }, prepared ?? body.password, new Date(now));
        await tx.platClientAccount.update({ where: { id: live.account.id }, data: { sessionsEndedAt: ended } });
        await tx.platClientPasswordReset.update({ where: { id: live.resetId }, data: { usedAt: new Date(now) } });
        const voided = await tx.platClientPasswordReset.updateMany({ where: firmScope(firmId, { accountId: live.account.id, id: { not: live.resetId }, usedAt: null, voidedAt: null }), data: { voidedAt: new Date(now) } });
        await this.line(tx, live.account, "platform.client.password_reset", "a client chose a new password from a forgot-password link; every session was ended", { resetId: live.resetId, otherLinksVoided: String(voided.count) },
          { sessionsEndedAt: acct.ended?.toISOString() ?? null }, { sessionsEndedAt: ended.toISOString() });
        return true;
      });
      return done ? { reset: true, firmKey } : dead();
    });
  }

  /** A signed-in client changes their password: every other session ends; this device gets a fresh session. */
  async change(c: ClientContext, input: unknown) {
    if (this.credential.via !== "local" || !(this.port instanceof ClientLocalIdentity)) return NOT_SET_UP();
    const issuer = this.port;
    const body = parseInput(ChangeBody, input);
    if (!this.changeTries.take(c.accountId, this.clock.now())) return problem(429, "Too many tries", TOO_MANY, { code: "TOO_MANY_TRIES" });
    const a: Account = { id: c.accountId, firmId: c.firmId, personId: c.personId, email: c.email };
    if (!body.currentPassword || !(await this.credential.verify(this.db as never, { firmId: c.firmId, accountId: c.accountId }, body.currentPassword))) {
      await this.db.$transaction((tx) => this.line(tx, a, "platform.client.password_change_refused", "a client's password change was refused (wrong current password)", { why: "wrong current password" }, null, null));
      return problem(FIELD_ERROR_STATUS, "Check the details", `One field needs a change: currentPassword: ${CURRENT_WRONG} Nothing was saved.`, { code: "CURRENT_PASSWORD_WRONG", fields: { currentPassword: CURRENT_WRONG } });
    }
    this.changeTries.give(c.accountId);
    if (loosePassword(body.newPassword) === loosePassword(c.email)) return problem(FIELD_ERROR_STATUS, "Check the details", "One field needs a change: newPassword: Choose a password that is not your email address. Nothing was saved.", { code: "INVALID", fields: { newPassword: "Choose a password that is not your email address." } });
    const prepared: Prepared | undefined = this.credential.prepare ? await this.credential.prepare(body.newPassword) : undefined;
    const out = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${c.firmId}:${c.personId}`}))`;
      const [acct] = await tx.$queryRaw<{ last: Date | null; ended: Date | null; status: string }[]>`select last_sign_in_at as last, sessions_ended_at as ended, status::text as status from platform_client_account where id = ${c.accountId}::uuid and firm_id = ${c.firmId}::uuid for update`;
      // The session itself ended while the password was checked (signed out elsewhere, paused): nothing changes.
      if (acct?.status !== "ACTIVE" || (acct.ended && c.authTime * 1000 <= acct.ended.getTime())) return null;
      const now = this.clock.now();
      const ended = Math.max(now, c.authTime * 1000, acct.last?.getTime() ?? 0, acct.ended?.getTime() ?? 0), at = ended + 1;
      await this.credential.setPassword(tx, { firmId: c.firmId, accountId: c.accountId }, prepared ?? body.newPassword, new Date(now));
      await tx.platClientAccount.update({ where: { id: c.accountId }, data: { sessionsEndedAt: new Date(ended), lastSignInAt: new Date(at) } });
      await this.line(tx, a, "platform.client.password_changed", "a client changed their password; every other session was ended", {},
        { sessionsEndedAt: acct.ended?.toISOString() ?? null }, { sessionsEndedAt: new Date(ended).toISOString() });
      return { at };
    });
    if (!out) return problem(401, "Sign in again", "This session was ended. Sign in again.", { code: "SESSION_ENDED" });
    return { changed: true, token: issuer.issue(c.accountId, { authTimeMs: out.at }), tokenType: "Bearer", expiresIn: CLIENT_LOCAL_TTL_SECONDS, firmKey: c.firmKey };
  }

  private async inLinkFirm<T>(firmKey: string, token: string, run: (firmId: string, firm: { key: string }, hash: string) => Promise<T>): Promise<T> {
    if (typeof token !== "string" || !TOKEN.test(token) || typeof firmKey !== "string" || !firmKey || firmKey.length > 100) return dead();
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${firmKey}) as f`)[0]?.f;
    if (!firmId) return dead();
    return withFirm(firmId, async () => {
      enterFirm(firmId);   // PF-12: the door runs as the link's firm, so another firm's link is not found
      const firm = await this.db.platformFirm.findUnique({ where: { id: firmId }, select: { key: true, status: true } });
      if (!firm) return dead();
      if (firm.status === "DELETED") return problem(401, "Portal closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
      return run(firmId, firm, resetHashOf(token));
    });
  }

  /** A link that still works: not used, not voided, not expired, its account ACTIVE, its person not merged away. */
  private async liveLink(db: Pick<Db, "platClientPasswordReset" | "foPerson">, firmId: string, hash: string): Promise<Live | null> {
    const r = await db.platClientPasswordReset.findFirst({ where: firmScope(firmId, { tokenHash: hash }), select: { id: true, expiresAt: true, usedAt: true, voidedAt: true, account: { select: { id: true, firmId: true, status: true, personId: true, email: true } } } });
    if (!r || r.usedAt || r.voidedAt || r.expiresAt.getTime() <= this.clock.now() || r.account.status !== "ACTIVE") return null;
    const p = await db.foPerson.findFirst({ where: firmScope(firmId, { id: r.account.personId, mergedIntoId: null }), select: { id: true } });
    return p ? { resetId: r.id, expiresAt: r.expiresAt, account: { id: r.account.id, firmId: r.account.firmId, personId: r.account.personId, email: r.account.email } } : null;
  }

  /** One audit line about the account, as the client (person:<id>, CLIENT; AG-15-38); never a password, token or email. */
  private line(tx: Tx, a: Account, action: string, summary: string, detail: Record<string, string | null>, before: Record<string, string | null> | null, after: Record<string, string | null> | null) {
    return auditEvent.record(tx, { firmId: a.firmId, actor: clientActorWord(a.personId), action, entity: "platform_client_account", entityKey: a.id, summary, detail: { accountId: a.id, ...detail }, before, after });
  }
}

type R = { portalClient?: ClientContext };
type Rq = Parameters<typeof signInAddressOf>[0];

/** CP1-PASSWORD's doors. Never cached (no-store), as the other sign-in doors. */
@Controller("api/portal/password")
export class PortalPasswordController {
  constructor(@Inject(ClientPassword) private readonly password: ClientPassword) {}

  @Post("forgot") @HttpCode(202) @Header("Cache-Control", "no-store") @PortalSignIn("the forgot-password door: there is no session")
  forgot(@Body() b: unknown, @Req() r: Rq) { return this.password.forgot(b, signInAddressOf(r)); }

  @Get("reset/:firmKey/:token") @Header("Cache-Control", "no-store") @PortalSignIn("a forgot-password link: there is no session")
  check(@Param("firmKey") firmKey: string, @Param("token") token: string) { return this.password.check(firmKey, token); }

  @Post("reset/:firmKey/:token") @HttpCode(200) @Header("Cache-Control", "no-store") @PortalSignIn("a forgot-password link: there is no session")
  reset(@Param("firmKey") firmKey: string, @Param("token") token: string, @Body() b: unknown) { return this.password.reset(firmKey, token, b); }

  @Post("change") @HttpCode(200) @Header("Cache-Control", "no-store") @PortalClient("a client changes their own password")
  change(@Req() r: R, @Body() b: unknown) { return this.password.change(clientOf(r), b); }
}
