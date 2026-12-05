// PF-4b (contracts §7 §1.2; concept pf-6-staff BR-4, -5, -7, -9): web session and invitation acceptance. Each change: one
// transaction holding the firm's row lock, the actor re-checked under it (as PF-4), one AuditPort line in it. Ending
// sessions = a revocation row: the guard refuses every token signed in at or before it (PF-4), so all end at once.
import { Inject, Injectable } from "@nestjs/common";
import type { PlatformRole, Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { EVENT, StaffJoinedPayload } from "../../../../../ports/events.ts";
import type { AuditValues } from "../../../../../ports/audit.ts";
import type { MailPort } from "../../../../../ports/mail.ts";
import { MessageRefused } from "../../../../../ports/messages.ts";
import { Db } from "../../../core.ts";
import { auditEvent } from "../../audit/audit-event.ts";
import { mailIn, mailReady } from "../../messages/send/mail.ts";
import { firmScope, notInFirm, withFirm } from "../../firm-scope.ts";
import { actorWord } from "../audit.ts";
import { writeMoneyKeysGranted } from "../money-line.ts";
import { FIRM_KEY, forbidden, problem, unauthorized, type StaffContext } from "../keys.ts";
import { PlatformClock } from "../port.ts";
import { PlatformIdentity } from "../service.ts";
import { MAIL_PORT, SYSTEM_REPLY_TO } from "./mail.ts";
import { IDENTITY_ADMIN_PORT, LocalIdentityAdmin, passwordBreaksRule, passwordRule, type IdentityAdminPort } from "./provider.ts";
import { FIRST_OWNER, FIRST_OWNER_WORDS, firstOwnerRefusal, setPasswordMail } from "./first-owner.ts";
import { publicLink } from "./links.ts";
import { ConfigRefused, platformConfig } from "../../config/settings.ts";
import { requireStepUp } from "./step-up.ts";
import { BUSY_WORDS_INVITEE, busyOnLockTimeout, FIRM_TX, lockFirm, roomForProvider, SIGN_OUT_TX, txClock } from "./firm-lock.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** PF-6m2: the audit line of an invitation refused at accept because its inviter may no longer give it. */
export const INVITER_REFUSED = "platform.invitation.refused_inviter";
/** The refusal line's words per reason (role names follow the last one). */
const REFUSAL_WORDS = { inviter_not_found: "its inviter is not a staff member of this firm", inactive: "its inviter is no longer active", may_no_longer_invite: "its inviter may no longer invite people", role_no_longer_givable: "its inviter may no longer give",
  first_owner_not_allowed: "the staging first-Owner invitation is no longer allowed (production, a staff member has signed in, or no seat)" } as const;
/** PF-4bs part 4: the advisory lock's wait at the set-password callback (concept N1: shared by both tasks, no migration). */
const PASSWORD_LOCK_WAIT = "5s";
const PASSWORD_TX = { maxWait: 2_000, timeout: 12_000 } as const;
const environmentNow = (): string => { try { return platformConfig().environment; } catch (e) { if (e instanceof ConfigRefused) return "local"; throw e; } };
const codeRefused = (): never => unauthorized("This sign-in link has been used or has expired. Sign in again.", "SIGN_IN_CODE_REFUSED");
/** The sign-in code as the doors take it: a non-empty string of at most 2,000 characters, else 401 SIGN_IN_CODE_REFUSED. */
const codeIn = (code: unknown): string => (typeof code === "string" && code && code.length <= 2000 ? code : codeRefused());
/** The invite door's key (identity/routes.ts, POST staff/invitations): an inviter who lost it may no longer invite. */
const INVITE_KEY = "agent/staff:manage";
/** The Accept page's words (BR-4), fixed. */
export const INVITE_WORDS = { expired: (firm: string) => `This invitation has expired. Ask ${firm} to send a new one.`, notValid: "This invitation is no longer valid." };

type InvRow = { id: string; firm_id: string; email: string; display_name: string | null; roles: PlatformRole[]; invited_by: string; accepted_at: Date | null; revoked_at: Date | null; expired: boolean; firm_name: string; firm_key: string };

@Injectable()
export class PlatformSession {
  constructor(@Inject(Db) private readonly db: Db, @Inject(IDENTITY_ADMIN_PORT) readonly admin: IdentityAdminPort, @Inject(MAIL_PORT) readonly mail: MailPort,
    @Inject(PlatformClock) private readonly clock: PlatformClock, @Inject(PlatformIdentity) private readonly id: PlatformIdentity) {}

  /** One transaction holding the firm's row lock; the actor is checked again under it (PF-4's break m2). */
  /** `bounded` (the default) for the changes that call the sign-in provider: lockFirm inside FIRM_TX, a lock wait that runs
   *  out answering 503 FIRM_BUSY. A person's own sign-out calls no provider and passes `{ bounded: false }` (#3217 r3-m2). */
  async inFirm<T>(actor: StaffContext, fn: (tx: Tx) => Promise<T>, o: { bounded: boolean } = { bounded: true }): Promise<T> {
    const firmId = firmScope(actor.firmId).firmId;
    return this.db.$transaction(async (tx) => txClock(async () => {
      if (o.bounded) await lockFirm(tx, firmId);   // as PF-4's inFirm (J-5 B1); PF-4bc: a bounded wait
      else await tx.$queryRaw`select id from platform_firm where id = ${firmId}::uuid for no key update`;   // as PF-4's inFirm
      const me = await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: actor.staffId }), select: { status: true, grants: { where: { endedAt: null }, select: { role: true } } } });
      const rev = await tx.platformSessionRevocation.findFirst({ where: firmScope(firmId, { staffId: actor.staffId }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } });
      if (me?.status !== "ACTIVE" || (rev && actor.authTime * 1000 <= rev.revokedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
      if (me.grants.map((g) => g.role).sort().join() !== [...actor.roles].sort().join()) problem(409, "Your roles changed", "Your roles changed while this was being sent. Nothing was saved; try again.", { code: "ROLES_CHANGED" });
      return fn(tx);
    }), o.bounded ? FIRM_TX : SIGN_OUT_TX).catch((e: unknown) => (o.bounded ? busyOnLockTimeout(e) : Promise.reject(e)));
  }

  private async target(tx: Tx, firmId: string, id: string) {
    const t = UUID.test(id) ? await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: id.toLowerCase() }), include: { grants: { where: { endedAt: null }, select: { role: true } } } }) : null;
    return t ?? notInFirm("staff member");
  }

  /** Ends every session of a person now (one revocation row; the guard reads it on their next request). */
  private async endSessions(tx: Tx, actor: StaffContext, staffId: string, reason: string) {
    // At least the person's latest sign-in (the stand-in may date one a few ms ahead of the clock: break B6), read under
    // the person's row lock, so a sign-in in progress is seen and a later one waits for this change (J-5 re-review m2).
    await tx.$queryRaw`select id from platform_staff where id = ${staffId}::uuid and firm_id = ${firmScope(actor.firmId).firmId}::uuid for update`;
    const last = (await tx.platformStaff.findFirst({ where: firmScope(actor.firmId, { id: staffId }), select: { lastSignInAt: true } }))?.lastSignInAt?.getTime() ?? 0;
    await tx.platformSessionRevocation.create({ data: { firmId: actor.firmId, staffId, revokedAt: new Date(Math.max(this.clock.now(), last, staffId === actor.staffId ? actor.authTime * 1000 : 0)), reason } });
  }
  /** R1.8 (QA-594): before and after are the change's values (the session revocation each of these writes). */
  private audit(tx: Tx, actor: StaffContext, action: string, entityKey: string, summary: string, detail: Record<string, string>, before: AuditValues | null, after: AuditValues | null) {
    return auditEvent.record(tx, { firmId: actor.firmId, actor: actorWord(actor.staffId), action, entity: "platform_staff", entityKey, summary, detail, before, after });
  }

  // ------------------------------------------------------------------------------------------- invitations (public)
  private async invitation(tx: Tx | Db, token: unknown, lock: boolean): Promise<InvRow | null> {
    if (typeof token !== "string" || !TOKEN.test(token)) return null;
    const hash = createHash("sha256").update(token).digest("hex");
    const rows = lock
      ? await tx.$queryRaw<InvRow[]>`select i.id, i.firm_id, i.email, i.display_name, i.roles::text[] as roles, i.invited_by, i.accepted_at, i.revoked_at, (i.expires_at <= now()) as expired, f.operating_name as firm_name, f.key as firm_key
          from platform_invitation i join platform_firm f on f.id = i.firm_id where i.token_hash = ${hash} for update of i`
      : await tx.$queryRaw<InvRow[]>`select i.id, i.firm_id, i.email, i.display_name, i.roles::text[] as roles, i.invited_by, i.accepted_at, i.revoked_at, (i.expires_at <= now()) as expired, f.operating_name as firm_name, f.key as firm_key
          from platform_invitation i join platform_firm f on f.id = i.firm_id where i.token_hash = ${hash}`;
    return rows[0] ?? null;
  }
  /** PF-12b part 2: the invitation's firm through the narrow definer lookup (its id only, by the token's hash), else null. */
  private async invitationFirm(token: unknown): Promise<string | null> {
    if (typeof token !== "string" || !TOKEN.test(token)) return null;
    const hash = createHash("sha256").update(token).digest("hex");
    return (await this.db.$queryRaw<{ f: string | null }[]>`select platform_invitation_firm(${hash}) as f`)[0]?.f ?? null;
  }
  private static stateOf(i: InvRow | null) { return !i || i.accepted_at || i.revoked_at ? "NOT_VALID" : i.expired ? "EXPIRED" : "VALID"; }

  /** GET /api/public/invitations/:token: valid (firm, email), expired, or no longer valid (used, revoked or unknown: one answer). */
  async invitationState(token: string) {
    // PF-12b part 2: the token is the only key; its firm comes from the narrow lookup, and the invitation is read as that firm.
    const firmId = await this.invitationFirm(token);
    const i = firmId ? await withFirm(firmId, () => this.invitation(this.db, token, false)) : null, state = PlatformSession.stateOf(i);
    if (state === "VALID") return { state, firmName: i!.firm_name, email: i!.email, next: "Continue to set your password" };
    if (state === "EXPIRED") return { state, firmName: i!.firm_name, words: INVITE_WORDS.expired(i!.firm_name) };
    return { state, words: INVITE_WORDS.notValid };
  }

  /** POST …/accept: one staff member and one provider user (its own email suppressed), the invitation used, the hand-off
   *  to set a password. The invitation row is locked, so a second accept (parallel or later) finds it used. */
  async accept(token: string) {
    // PF-12b part 2: the token is the only key. Its firm comes from the narrow lookup and the accept runs as that firm; the
    // email is checked across every firm (one account, one firm) by the yes-or-no lookup platform_staff_email_taken.
    const firmId = await this.invitationFirm(token);
    if (!firmId) problem(410, "Invitation not valid", INVITE_WORDS.notValid, { code: "INVITATION_NOT_VALID", state: "NOT_VALID" });
    return withFirm(firmId, () => this.db.$transaction(async (tx) => txClock(async () => {
      const pre = await this.invitation(tx, token, false);   // one lock order with PF-4's resend and revoke: firm, then invitation
      if (pre) await lockFirm(tx, pre.firm_id);   // as inFirm (J-5 B1); PF-4bc: a bounded wait
      // PF-11c (break M3): a firm closed on day 90 takes no new staff member; read under the firm's lock the close also takes.
      // PF-27 (review M5): nor does a firm under a security lock (an invitation sent before the lock stays unused).
      if (pre && ["DELETED", "SECURITY_LOCK"].includes((await tx.platformFirm.findFirst({ where: { id: pre.firm_id }, select: { status: true } }))?.status ?? ""))
        problem(410, "Invitation not valid", INVITE_WORDS.notValid, { code: "INVITATION_NOT_VALID", state: "NOT_VALID" });
      const i = await this.invitation(tx, token, true), state = PlatformSession.stateOf(i);
      if (state === "EXPIRED") problem(410, "Invitation expired", INVITE_WORDS.expired(i!.firm_name), { code: "INVITATION_EXPIRED", state });
      if (state !== "VALID") problem(410, "Invitation not valid", INVITE_WORDS.notValid, { code: "INVITATION_NOT_VALID", state });
      const inv = i!;
      // PF-6m2 (break F1; BR-1, BR-4): the inviter is checked again here, under the firm's lock (the lock deactivation and
      // role change take first), so an inviter who has since left or lost the keys hands nothing out.
      const refused = await this.inviterRefusal(tx, inv);
      if (refused) {
        await tx.$executeRaw`update platform_invitation set revoked_at = now() where id = ${inv.id}::uuid`;
        await auditEvent.record(tx, { firmId: inv.firm_id, actor: "system:invitation-accept", action: INVITER_REFUSED, entity: "platform_invitation", entityKey: inv.id,
          summary: `an invitation was refused at accept: ${REFUSAL_WORDS[refused.reason]}${refused.roles.length ? ` ${refused.roles.join(", ")}` : ""}`,
          // The inviter only as a staff word (break F2: never a raw invited_by, which could be anything the column holds).
          detail: { invitationId: inv.id, ...(refused.by ? { invitedBy: `staff:${refused.by}` } : {}), reason: refused.reason, roles: refused.roles }, before: { status: "PENDING" }, after: { status: "REVOKED" } });
        return { refused };   // committed: the invitation stays no longer valid, and the line stays
      }
      if (await tx.platformStaff.findFirst({ where: firmScope(inv.firm_id, { email: inv.email }), select: { id: true } })) problem(410, "Invitation not valid", INVITE_WORDS.notValid, { code: "INVITATION_NOT_VALID", state: "NOT_VALID" });
      // One sign-in account is one firm's staff member (identity_subject is unique): the invitee, who holds the link, is told plainly.
      if ((await tx.$queryRaw<{ taken: boolean }[]>`select platform_staff_email_taken(${inv.email}) as taken`)[0]?.taken) problem(409, "Use another email", `This email already signs in to another firm. Ask ${inv.firm_name} to invite another address.`, { code: "EMAIL_IN_ANOTHER_FIRM" });
      // PF-4dn: the name the inviter typed, else the part of the email before the @ (as before).
      const staff = await tx.platformStaff.create({ data: { firmId: inv.firm_id, email: inv.email, displayName: inv.display_name ?? inv.email.split("@")[0].slice(0, 100), status: "ACTIVE" } });
      for (const role of inv.roles) await tx.platformRoleGrant.create({ data: { firmId: inv.firm_id, staffId: staff.id, role, grantedBy: inv.invited_by } });
      // PF-6m (QA-478; PF-6b ruling 2 (b)): money keys given by an invitation write the same line as the role-change door,
      // by the inviter (as the grant rows record), before the provider call so a refusal rolls it back too.
      await writeMoneyKeysGranted(tx, { firmId: inv.firm_id, firmKey: inv.firm_key, actor: inv.invited_by, staffId: staff.id, roles: inv.roles });
      await tx.$executeRaw`update platform_invitation set accepted_at = now() where id = ${inv.id}::uuid`;
      await auditEvent.record(tx, { firmId: inv.firm_id, actor: "system:invitation-accept", action: "platform.invitation.accepted", entity: "platform_invitation", entityKey: inv.id, summary: `an invitation was accepted; a staff member joined (${inv.roles.join(", ")})`, detail: { invitationId: inv.id, staffId: staff.id, roles: inv.roles, ...(inv.invited_by === FIRST_OWNER ? { why: FIRST_OWNER_WORDS } : {}) },
        before: { status: "PENDING" }, after: { status: "ACCEPTED", staffId: staff.id, email: staff.email, displayName: staff.displayName, roles: inv.roles } });
      // Last, so a refused provider call rolls everything back (AdminCreateUser with MessageAction SUPPRESS). The lock bound
      // ends here (review m1): what follows waits within FIRM_TX as before; a refusal after it is safe (createUser is idempotent).
      roomForProvider(tx, BUSY_WORDS_INVITEE);   // breaker m1: never a provider change that cannot commit in time
      await tx.$executeRawUnsafe("set local lock_timeout to default");
      const { subject } = await this.admin.createUser(inv.email);
      await tx.platformStaff.update({ where: { id: staff.id }, data: { identitySubject: subject } });
      await tx.moduleEvent.create({ data: { firmId: inv.firm_id, type: EVENT.STAFF_JOINED, subjectId: staff.id, payload: StaffJoinedPayload.parse({ staffId: staff.id, invitationId: inv.id }) } });   // last (PF-3 m8)
      return { staffId: staff.id, firmKey: inv.firm_key, roles: inv.roles, handOff: await this.admin.handOff(inv.firm_key, inv.email) };
    }), FIRM_TX).catch((e: unknown) => busyOnLockTimeout(e, BUSY_WORDS_INVITEE)).then((out) => "refused" in out ? problem(410, "Invitation not valid", INVITE_WORDS.notValid, { code: "INVITATION_NOT_VALID", state: "NOT_VALID" }) : out));
  }

  /** PF-6m2: why the inviter (`invited_by`) may no longer hand this invitation out, else null. The same rule as invite
   *  time: a staff member of the same firm, active, still holding the invite door's key, and every key of every role
   *  invited (identity/service.ts roleRules; the guard's firm keys), the Owner role only from an Owner. Role names only. */
  private async inviterRefusal(tx: Tx, inv: InvRow): Promise<{ reason: keyof typeof REFUSAL_WORDS; by: string | null; roles: PlatformRole[] } | null> {
    // PF-4bs part 4 (concept §5): staging's first Owner has no inviter; it is allowed only for the Owner role alone and under
    // the tool's three conditions, read here under the firm's lock (the invitation already holds its seat).
    if (inv.invited_by === FIRST_OWNER) {
      const why = inv.roles.length === 1 && inv.roles[0] === "OWNER" ? await firstOwnerRefusal(tx, inv.firm_id, environmentNow(), 0, () => this.clock.now()) : "production";
      return why ? { reason: "first_owner_not_allowed", by: null, roles: [] } : null;
    }
    const id = (/^staff:(.+)$/.exec(inv.invited_by)?.[1] ?? "").toLowerCase();
    const by = UUID.test(id) ? await tx.platformStaff.findFirst({ where: firmScope(inv.firm_id, { id }), select: { id: true, status: true, grants: { where: { endedAt: null }, select: { role: true } } } }) : null;
    if (!by) return { reason: "inviter_not_found", by: null, roles: [] };   // break F3: not "inactive" when there is nobody
    if (by.status !== "ACTIVE") return { reason: "inactive", by: by.id, roles: [] };
    const held = by.grants.map((g) => g.role);
    const keys = new Set((await tx.platformRolePermission.findMany({ where: { role: { in: held } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)));
    if (!keys.has(INVITE_KEY)) return { reason: "may_no_longer_invite", by: by.id, roles: [] };   // break F1: the invite door's own key
    const needed = await tx.platformRolePermission.findMany({ where: { role: { in: inv.roles } }, select: { role: true, permissionKey: true } });
    const beyond = inv.roles.filter((r) => (r === "OWNER" && !held.includes("OWNER")) || needed.some((k) => k.role === r && !keys.has(k.permissionKey)));
    return beyond.length ? { reason: "role_no_longer_givable", by: by.id, roles: beyond } : null;
  }

  // ---------------------------------------------------------------------------------------------------- the session
  /** POST /api/platform/session/callback { code }: the sign-in code (in the body, never in a URL or a log line) → a session (the local stand-in through PF-4's sign-in,
   *  which also ends any older session: one session at a time). */
  async callback(input: unknown) {
    const code = codeIn(input);
    // PF-4bs part 4 (concept §3): on Cognito the code alone never signs anyone in: it says whose password the page sets, and
    // nothing is used up (the page keeps the code for its second post, {code, password}).
    if (this.admin.via === "cognito") { const { email } = await this.admin.redeem(code); return { step: "set-password" as const, email }; }
    const who = await this.admin.redeem(code);
    const session = await this.id.localSignIn({ firmKey: who.firmKey, email: who.email, secondStep: true });
    if (this.admin instanceof LocalIdentityAdmin) this.admin.enrolled(session.staffId);
    return session;
  }

  /** PF-4bs part 4 (concept r3 §3): POST /api/platform/session/callback {code, password}: the person's first password. A
   *  password the rule refuses is 422 before the code is read, so the code stays usable. Then the code (Cognito: opened,
   *  nothing used up; local: one use), the staff row read as its firm, and under pg_advisory_xact_lock(hashtext(sub)) (lock
   *  wait 5 s) the provider must still say FORCE_CHANGE_PASSWORD, so a replayed code, or two posts of one code at once, set
   *  it once (the other: 401 SIGN_IN_CODE_REFUSED). One audit line, rolled back if the provider refuses. Answers the email;
   *  routes.ts then runs the sign-in door's password step, which answers the set-up step. The password is never stored,
   *  logged or answered here. */
  async setPassword(input: unknown, password: string): Promise<{ email: string }> {
    const code = codeIn(input);
    if (passwordBreaksRule(password)) return passwordRule();
    const who = await this.admin.redeem(code);
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${who.firmKey}) as f`)[0]?.f;
    if (!firmId) return codeRefused();
    return withFirm(firmId, () => this.db.$transaction(async (tx) => {
      const staff = await tx.platformStaff.findFirst({ where: firmScope(firmId, { email: who.email.toLowerCase() }), select: { id: true, status: true, identitySubject: true, email: true, firm: { select: { key: true, status: true } } } });
      if (!staff || staff.status !== "ACTIVE" || !staff.identitySubject || staff.firm.status === "DELETED") return codeRefused();
      await tx.$executeRawUnsafe(`set local lock_timeout = '${PASSWORD_LOCK_WAIT}'`);
      await tx.$queryRaw`select pg_advisory_xact_lock(hashtext(${staff.identitySubject}))::text as held`;
      await auditEvent.record(tx, { firmId, actor: actorWord(staff.id), action: "platform.staff.password_set", entity: "platform_staff", entityKey: staff.id, summary: "a staff member set their first password through the set-password link", detail: { staffId: staff.id }, before: { signInState: "WAITING_FOR_FIRST_SET_UP" }, after: { signInState: "OWN_CHOICE_SET" } });
      await this.admin.setFirstPassword({ staffId: staff.id, subject: staff.identitySubject, email: staff.email }, password);
      return { email: staff.email };
    }, PASSWORD_TX)).catch((e: unknown) => busyOnLockTimeout(e, "Someone is setting this password right now. Try again in a moment."));
  }

  /** PF-4bs part 4 (concept r3 §3, N4): POST /api/platform/staff/:id/set-password-link: a new set-password link for a person
   *  who has not set a password yet (the provider says FORCE_CHANGE_PASSWORD), mailed only to the address the provider holds
   *  for them and only when it equals our staff row's (else 409 SIGN_IN_ADDRESS_DIFFERS: an email changed by an admin never
   *  redirects a never-set password). An Owner's only by an Owner. Audited; through MailPort, written in this transaction. */
  async setPasswordLink(actor: StaffContext, id: string) {
    let dispatch = async () => {};
    await mailReady(this.mail, actor.firmId);
    const out = await this.inFirm(actor, async (tx) => {
      const t = await this.target(tx, actor.firmId, id);
      if (t.grants.some((g) => g.role === "OWNER") && !actor.roles.includes("OWNER")) forbidden("Only an Owner sends an Owner a set-password link.", "OWNER_ONLY");
      if (t.status !== "ACTIVE") problem(409, "Not active", "This person is not active, so no link is sent.", { code: "STAFF_NOT_ACTIVE" });
      roomForProvider(tx);
      let state: { email: string | null; pending: boolean };
      try { state = await this.admin.passwordState({ staffId: t.id, subject: t.identitySubject, email: t.email }); }
      catch (e) { if ((e as { getResponse?: () => { code?: unknown } })?.getResponse?.()?.code === "SIGN_IN_ACCOUNT_MISMATCH") return addressDiffers(); throw e; }
      if (state.email === null) problem(409, "No sign-in account", "This person has no sign-in account yet: they open their invitation first.", { code: "NO_SIGN_IN_ACCOUNT" });
      if (state.email !== t.email.toLowerCase()) return addressDiffers();
      if (!state.pending) problem(409, "Password already set", "This person has already set their password; they sign in with it.", { code: "PASSWORD_ALREADY_SET" });
      const firm = await tx.platformFirm.findFirstOrThrow({ where: { id: actor.firmId }, select: { key: true, operatingName: true } });
      const url = publicLink((await this.admin.handOff(firm.key, t.email)).url);
      await this.audit(tx, actor, "platform.staff.set_password_link_sent", t.id, "a new set-password link was sent", { staffId: t.id }, null, { linkSent: true });
      let held = false;
      try { ({ dispatch, held } = await mailIn(this.mail, tx, setPasswordMail(actor.firmId, t.id, t.email, firm.operatingName, url))); }
      catch (e) { if (e instanceof MessageRefused) problem(409, "Link not sent", "We can't send this person email (their address does not take email from the firm, for example after a bounce), so no link was sent.", { code: "LINK_NOT_SENT" }); throw e; }
      if (held) problem(409, "Daily email limit reached", "Your firm has sent its email limit for today, so the link could not go now. Try again tomorrow.", { code: "LINK_HELD_DAILY_LIMIT" });
      return { staffId: t.id, linkSent: true };
    });
    await dispatch();
    return out;
  }

  /** POST /api/platform/session/sign-out: this person's session ends now. */
  async signOut(actor: StaffContext) {
    await this.inFirm(actor, async (tx) => {
      await this.endSessions(tx, actor, actor.staffId, "signed-out");
      await this.audit(tx, actor, "platform.staff.signed_out", actor.staffId, "a staff member signed out", { staffId: actor.staffId }, null, { sessionsEnded: "signed-out" });
    }, { bounded: false });   // #3217 r3-m2: no provider call, so the firm lock is waited for as before PF-4bc
    return { signedOut: true };
  }

  /** POST /api/platform/staff/:id/sign-out-everywhere (BR-7): every session of that person ends at once, without
   *  deactivating them. An Owner's sessions are ended only by an Owner (as deactivating one, PF-4). */
  async signOutEverywhere(actor: StaffContext, id: string) {
    return this.inFirm(actor, async (tx) => {
      const t = await this.target(tx, actor.firmId, id);
      if (t.grants.some((g) => g.role === "OWNER") && t.id !== actor.staffId && !actor.roles.includes("OWNER")) forbidden("Only an Owner signs an Owner out everywhere.", "OWNER_ONLY");
      await this.endSessions(tx, actor, t.id, "signed-out-everywhere");
      await this.audit(tx, actor, "platform.staff.signed_out_everywhere", t.id, "a staff member was signed out everywhere (every session ended)", { staffId: t.id }, null, { sessionsEnded: "signed-out-everywhere" });
      roomForProvider(tx);   // breaker m1
      await this.admin.signOutEverywhere({ staffId: t.id, subject: t.identitySubject, email: t.email });
      return { staffId: t.id, signedOutEverywhere: true };
    });
  }

  /** POST /api/platform/staff/:id/reset-two-step (question 3 decided: recovery by an Owner or Admin after their own
   *  step-up; OWASP "Resetting MFA"): nobody resets their own; an Owner's only by an Owner; the person's sessions end, they
   *  are emailed through MailPort, and they set up the second step again at their next sign-in. */
  async resetTwoStep(actor: StaffContext, id: string) {
    let dispatch = async () => {};
    await mailReady(this.mail, actor.firmId);   // before the firm's row lock (break m1)
    const out = await this.inFirm(actor, async (tx) => {
      const t = await this.target(tx, actor.firmId, id);
      if (!actor.roles.includes("OWNER") && !actor.roles.includes("ADMIN")) forbidden("Only an Owner or Admin resets a person's two-step sign-in.", "OWNER_OR_ADMIN_ONLY");
      if (t.id === actor.staffId) forbidden("Nobody resets their own two-step sign-in. Ask another Owner or Admin.", "OWN_TWO_STEP");
      if (t.grants.some((g) => g.role === "OWNER") && !actor.roles.includes("OWNER")) forbidden("Only an Owner resets an Owner's two-step sign-in.", "OWNER_ONLY");
      if (t.status === "DEACTIVATED") problem(409, "Deactivated", "This person is deactivated: reactivate them first.", { code: "STAFF_NOT_ACTIVE" });
      requireStepUp(actor, this.clock.now(), "Resetting a person's two-step sign-in");
      await this.endSessions(tx, actor, t.id, "two-step-reset");
      await this.audit(tx, actor, "platform.staff.two_step_reset", t.id, "a staff member's two-step sign-in was reset by an Owner or Admin; their sessions ended", { staffId: t.id }, { twoStep: "SET_UP" }, { twoStep: "RESET", sessionsEnded: "two-step-reset" });
      // The out-of-band notice first: a mail failure changes nothing at the provider (the transaction rolls back). PF-19r:
      // written into the outbox inside this transaction (it holds the firm's row lock), sent after the commit.
      let held = false;
      try {
        ({ dispatch, held } = await mailIn(this.mail, tx, { firmId: actor.firmId, to: t.email, replyTo: SYSTEM_REPLY_TO, class: "TRANSACTIONAL", templateKey: "identity.two_step_reset", subject: "Your two-step sign-in was reset",
          person: { kind: "STAFF", id: t.id }, text: "An Owner or Admin of your firm reset your two-step sign-in. The next time you sign in, you set it up again. If you did not ask for this, tell your firm's Owner at once." }));
      } catch (e) {
        if (e instanceof MessageRefused) problem(409, "Notice not sent", "Update this person's email address first; we can't send them the reset notice (their address does not take email from the firm, for example after a bounce), so their two-step sign-in was not reset.", { code: "NOTICE_NOT_SENT" });
        throw e;
      }
      // A security notice is never left for tomorrow (break M1): the firm's daily email limit holds it, so nothing changes.
      if (held) problem(409, "Daily email limit reached", "Your firm has sent its email limit for today, so the notice to this person could not go now and their two-step sign-in was not reset. Try again tomorrow.", { code: "NOTICE_HELD_DAILY_LIMIT" });
      roomForProvider(tx);   // breaker m1
      await this.admin.resetTwoStep({ staffId: t.id, subject: t.identitySubject, email: t.email });
      return { staffId: t.id, twoStep: { method: null }, notified: true };
    });
    await dispatch();
    return out;
  }
}

const addressDiffers = (): never => problem(409, "Address differs", "The sign-in account holds another email address than this person's record, so no link was sent. Contact support.", { code: "SIGN_IN_ADDRESS_DIFFERS" });
