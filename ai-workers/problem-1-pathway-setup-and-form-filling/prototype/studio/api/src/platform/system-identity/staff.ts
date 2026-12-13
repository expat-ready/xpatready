// PF-4s part 2 (SA-7-4, SA-7-10, SA-7-12, SA-7-22, SA-7-23, SA-7-25, SA-7-29, SA-7-31; SA7-D5, SA7-D21): ExpatReady's
// own staff access. The guard (guard.ts) has already checked the route's keys, the step-up and the reason; here are the
// rules that need the target: nobody changes their own roles or status; only an Owner gives or removes the Owner role,
// with a reason; an Admin (system/platform-user:remove alone) is refused on a privileged target (one who holds the Owner
// role, SA7-D5); at least one active Owner stays (SA-7-25). Every change runs in one transaction under one lock, with the
// actor checked again inside it, so two concurrent changes cannot both pass the Owner floor.
// The call's one audit line (SA-7-20) is written here, not by the guard: ALLOWED inside the change's transaction with
// what changed ({ staffId, before, after }), or REFUSED with its code once the transaction is undone. Never both.
// PF-117 part 1 (SA-7-5, SA-7-6, SA-7-23): an invite, a Resend and a reactivation send a single-use link on an approved
// company domain (invites.ts), in the same transaction as the change; a pending invite can be cancelled. Still pool-side
// (part 2): a fresh second step at Reset MFA and destroying the methods at deactivation; here sessions end at once
// (sessionsEndedAt), which the guard refuses on the very next call.
// PF-117 part 2 (SA-7-22, SA-7-30, SA-2-26): a deactivation, in its one transaction, also destroys the person's password and
// second-step methods through the identity admin port (admin.ts: a delete that fails undoes the whole deactivation), ends
// any support session they have open (AUD-3b's table, through plat_support_session_end_for_staff; one line on that firm's
// trail), and, never blocked, lists the firms they manage with the staff the handover may go to; each such firm gets its
// fallback line (alerts to the shared team inbox until reassigned). It runs on the bypass use
// platform.system.staff-deactivate (one firm-less line, and each managed firm's own line).
import { HttpException, Inject, Injectable, Optional } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../core.ts";
import { FIELD_ERROR_STATUS, parseInput, strict } from "../http/input.ts";
import { PlatformClock } from "../identity/port.ts";
import { forbidden, problem, unauthorized } from "../identity/keys.ts";
import { REASON_MAX, SYSTEM_ROLES, type SystemStaffContext } from "./keys.ts";
import { lineText } from "./guard.ts";
import { SystemIdentity, type SystemAuditLine } from "./service.ts";
import { StaffInvites } from "./invites.ts";
import { asBypass, touchPlatform } from "../firm-scope.ts";
import { STAFF_INVITE_MAIL_USE } from "./staff-invite-mail.bypass.ts";
import { touchFirm, type BypassUse } from "../firm-scope.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { LocalStaffFactors, SYSTEM_IDENTITY_ADMIN, type SystemIdentityAdminPort } from "./admin.ts";
import { AM_ROLES, eligibleManagers, firmsManagedBy } from "../system-console/account-manager.ts";
import { STAFF_DEACTIVATE, STAFF_ROLES } from "../system-console/account-manager.bypass.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OWNER = "platform-owner", MANAGE = "system/platform-user:manage";
const ROLE = z.enum(Object.keys(SYSTEM_ROLES) as [keyof typeof SYSTEM_ROLES, ...(keyof typeof SYSTEM_ROLES)[]]);
const ROLES = z.array(ROLE).max(Object.keys(SYSTEM_ROLES).length).transform((r) => [...new Set(r)].sort());
// The reason's length is the guard's (REASON_MAX, counted after cleaning: 422 REASON_TOO_LONG naming reason); here only its type.
const REASON = z.string().max(REASON_MAX * 4).optional();
/** A name a person can see: at least one letter or digit once invisible characters go (breaker n1). */
const NAME = z.string().max(200).transform((v) => lineText(v, 200)).refine((v) => /[\p{L}\p{N}]/u.test(v), "Give a name a person can read.");
const PUBLISHER = "platform-content-publisher";
/** SA-7-5: the countries a Content publisher works on (ISO 3166-1 alpha-2), pre-set to Canada when none are given. */
const COUNTRIES = z.array(z.string().regex(/^[A-Za-z]{2}$/, "A two-letter country code, such as CA.").transform((c) => c.toUpperCase())).max(50).transform((c) => [...new Set(c)].sort());
export const InviteBody = strict({ email: z.string().trim().toLowerCase().email().max(320), displayName: NAME, roles: ROLES, countries: COUNTRIES.optional(), reason: REASON });
export const RolesBody = strict({ roles: ROLES, reason: REASON });
export const ReasonBody = strict({ reason: REASON });
export const ResetMfaBody = strict({ reason: REASON, verified: z.boolean().optional() });

/** The guard's line, ready for this call (set on the request for change routes). */
export type CallLine = Omit<SystemAuditLine, "outcome" | "code">;
/** `after`: run once the change has committed (the invite email's dispatch: review I2). */
type Done<T> = { result: T; target: Record<string, unknown>; after?: () => Promise<void> };
const codeOf = (e: unknown) => e instanceof HttpException ? String((e.getResponse() as { code?: unknown })?.code ?? `HTTP_${e.getStatus()}`) : "ERROR";

@Injectable()
export class SystemStaffAccess {
  constructor(@Inject(Db) private readonly db: Db, @Inject(SystemIdentity) private readonly identity: SystemIdentity, @Inject(PlatformClock) private readonly clock: PlatformClock,
    /** PF-117: the invite link (absent: an invite, Resend or reactivation is refused 503, never sent without one). */
    @Optional() @Inject(StaffInvites) private readonly invites?: StaffInvites,
    /** PF-117 part 2: destroys the sign-in methods at deactivation (absent: the local stand-in's store, admin.ts). */
    @Optional() @Inject(SYSTEM_IDENTITY_ADMIN) admin?: SystemIdentityAdminPort) { this.admin = admin ?? new LocalStaffFactors(); }
  private readonly admin: SystemIdentityAdminPort;
  private linkOrRefuse(): StaffInvites { return this.invites ?? problem(503, "Not set up", "Staff invites are not set up on this server.", { code: "INVITES_NOT_SET_UP" }); }

  /** One change: the lock, the actor again, the change, its ALLOWED line; or, when anything refuses it, one REFUSED line. */
  /** `mail`: the change writes a platform account email in its transaction (PF-117: invite, Resend, reactivation), so it
   *  runs on the bypass use platform.system.staff-invite-mail with its one firm-less line (review I1, I2). */
  private async change<T>(actor: SystemStaffContext, line: CallLine, fn: (tx: Tx, now: Date) => Promise<Done<T>>, opts: { mail?: true; use?: BypassUse } = {}): Promise<T> {
    const use = opts.use ?? (opts.mail ? STAFF_INVITE_MAIL_USE : null);
    const inTx = (body: (tx: Tx) => Promise<Done<T>>) => use
      ? asBypass(use, () => this.db.$transaction(async (tx) => { await touchPlatform(tx); return body(tx); }))
      : this.db.$transaction(body);
    try {
      const done = await inTx(async (tx) => {
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext('plat_system_staff_access'))`;   // SA-7-25: one change at a time
        const me = await tx.platSystemStaff.findUnique({ where: { id: actor.staffId }, select: { status: true, sessionsEndedAt: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
        if (me?.status !== "ACTIVE" || (me.sessionsEndedAt && actor.authTime * 1000 <= me.sessionsEndedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
        if (me.grants.map((g) => g.roleCode).sort().join() !== [...actor.roles].sort().join()) problem(409, "Your roles changed", "Your roles changed while this was being sent. Nothing was saved; try again.", { code: "ROLES_CHANGED" });
        const done = await fn(tx, new Date(this.clock.now()));
        await this.identity.audit({ ...line, target: { ...line.target, ...done.target }, outcome: "ALLOWED", code: null }, tx);
        return done;
      });
      await done.after?.();   // committed: the email goes now (a dispatch failure is left to the outbox sweep)
      return done.result;
    } catch (e) {
      await this.identity.audit({ ...line, outcome: "REFUSED", code: codeOf(e) });   // fail-closed: if this cannot be written, that error is the answer
      throw e;
    }
  }

  /** R1.10 A4: a malformed staff id is the same not-found as an unknown one (its words and code), answered before the body. */
  private static knownId(id: string) { if (!UUID.test(id)) problem(404, "Not found", "No ExpatReady staff member has that id.", { code: "STAFF_NOT_FOUND" }); }
  private async target(tx: Tx, id: string) {
    const t = UUID.test(id) ? await tx.platSystemStaff.findUnique({ where: { id: id.toLowerCase() }, include: { grants: { where: { endedAt: null }, select: { id: true, roleCode: true } } } }) : null;
    return t ?? problem(404, "Not found", "No ExpatReady staff member has that id.", { code: "STAFF_NOT_FOUND" });
  }
  private static rolesOf(t: { grants: { roleCode: string }[] }) { return t.grants.map((g) => g.roleCode).sort(); }

  /** SA7-D5: an Admin's :remove actions stop at a privileged target (an Owner) unless they also hold :manage. */
  private static privileged(actor: SystemStaffContext, t: { grants: { roleCode: string }[] }) {
    if (t.grants.some((g) => g.roleCode === OWNER) && !actor.keys.includes(MANAGE)) forbidden("Only a Platform Owner can do this to a Platform Owner.", "PRIVILEGED_TARGET");
  }
  private static notSelf(actor: SystemStaffContext, id: string, what: string) {
    if (id.toLowerCase() === actor.staffId) forbidden(`Nobody ${what} on themselves. Ask another Platform Owner.`, "OWN_ACCOUNT");
  }
  /** SA-7-12, SA-7-29: the Owner role is given or removed only by an Owner, with a written reason. */
  private static ownerRole(actor: SystemStaffContext, touched: boolean, reason: string | null) {
    if (!touched) return;
    if (!actor.roles.includes(OWNER)) forbidden("Only a Platform Owner gives or removes the Platform Owner role.", "OWNER_ONLY");
    // R1.10 A4: the reason is a field (422 naming it), after the Owner-only check (who may, before what is sent).
    if (!reason) problem(FIELD_ERROR_STATUS, "Give a reason", "Giving or removing the Platform Owner role needs a written reason.", { code: "REASON_REQUIRED", fields: { reason: "Giving or removing the Platform Owner role needs a written reason." } });
  }
  /** SA-7-25: the change would leave no active Owner. Through the API it is a second wall: the sender is an active Owner
   *  checked again under the lock and never the target, so two active Owners exist whenever it runs (review m2). */
  static async lastOwner(tx: Tx, staffId: string) {
    const owners = [...new Set((await tx.platSystemRoleGrant.findMany({ where: { roleCode: OWNER, endedAt: null, staff: { status: "ACTIVE" } }, select: { staffId: true } })).map((o) => o.staffId))];   // people, not grant rows (review n4)
    if (owners.length === 1 && owners[0] === staffId) problem(409, "The last Platform Owner", "ExpatReady always keeps at least one active Platform Owner. Give the role to someone else first.", { code: "LAST_OWNER" });
  }
  /** Ends every session the person has (the guard refuses a session that signed in at or before this moment). */
  private static async endSessions(tx: Tx, staffId: string, now: Date) {
    await tx.platSystemStaff.update({ where: { id: staffId }, data: { sessionsEndedAt: now } });
  }

  /** SA-7-4, SA-7-5, SA-7-6: a new staff member with their roles and countries, on an approved domain, and their link. */
  invite(actor: SystemStaffContext, line: CallLine, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      const b = parseInput(InviteBody, input), links = this.linkOrRefuse();
      SystemStaffAccess.ownerRole(actor, b.roles.includes(OWNER), line.reason);
      await links.mustBeApproved(b.email);
      if (await tx.platSystemStaff.findUnique({ where: { email: b.email }, select: { id: true } })) problem(409, "Already a staff member", "Someone already signs in with that work email.", { code: "STAFF_EXISTS" });
      const countries = b.countries?.length ? b.countries : b.roles.includes(PUBLISHER) ? ["CA"] : [];
      const s = await tx.platSystemStaff.create({ data: { email: b.email, displayName: b.displayName, grants: { create: b.roles.map((roleCode) => ({ roleCode })) } } });
      if (countries.length) await tx.platSystemStaffCountry.createMany({ data: countries.map((countryCode) => ({ staffId: s.id, countryCode })) });
      const sent = await links.issue(tx, s, actor.staffId, "INVITE", now);
      return { result: { staffId: s.id, status: "Invited" as const, roles: b.roles, countries, inviteExpiresAt: sent.expiresAt }, target: { staffId: s.id, before: null, after: { email: b.email, roles: b.roles, countries, inviteId: sent.inviteId } }, after: sent.dispatch };
    }, { mail: true });
  }

  /** SA-7-6: Resend issues a fresh link and voids the earlier one (an invited person, not yet set up, not deactivated). */
  resend(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      SystemStaffAccess.knownId(id);
      parseInput(ReasonBody, input);
      const links = this.linkOrRefuse(), t = await this.target(tx, id);
      if (t.status !== "ACTIVE") problem(409, "Not active", "Reactivate this person instead: that sends a fresh invite.", { code: "STAFF_NOT_ACTIVE" });
      const newest = await tx.platSystemStaffInvite.findFirst({ where: { staffId: t.id }, orderBy: { sentAt: "desc" }, select: { usedAt: true } });
      if (!newest || newest.usedAt) problem(409, "Already set up", "This person has already set up their sign-in: there is no invite to send again.", { code: "ALREADY_SET_UP" });
      await links.mustBeApproved(t.email);
      const sent = await links.issue(tx, t, actor.staffId, "RESEND", now);
      return { result: { staffId: t.id, status: "Invited" as const, inviteExpiresAt: sent.expiresAt }, target: { staffId: t.id, before: null, after: { inviteId: sent.inviteId, voided: sent.voided } }, after: sent.dispatch };
    }, { mail: true });
  }

  /** SA-7-6: a pending invite is cancelled; its link is refused from now on. */
  cancelInvite(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      SystemStaffAccess.knownId(id);
      parseInput(ReasonBody, input);
      const t = await this.target(tx, id);
      const open = await tx.platSystemStaffInvite.findFirst({ where: { staffId: t.id, usedAt: null, voidedAt: null, cancelledAt: null }, select: { id: true } });
      if (!open) problem(409, "No pending invite", "This person has no pending invite to cancel.", { code: "NO_PENDING_INVITE" });
      await tx.platSystemStaffInvite.update({ where: { id: open.id }, data: { cancelledAt: now }, select: { id: true } });
      return { result: { staffId: t.id, cancelled: true }, target: { staffId: t.id, before: { inviteId: open.id }, after: { cancelledAt: now.toISOString() } } };
    });
  }

  /** SA-7-30, SA-2-26: the firms a person manages now fall back to the team inbox (deactivated, or no longer an Owner or
   *  Admin: breaker r1 M1): each firm's fallback line, and the handover prompt's list. */
  private static async fallBack(tx: Tx, staffId: string, by: string, why: string) {
    const firms = await firmsManagedBy(tx, staffId);
    for (const f of firms) {
      await touchFirm(tx, f.firmId);
      await auditEvent.record(tx, { firmId: f.firmId, actor: by, action: "platform.firm.account_manager_inactive", entity: "platform_firm", entityKey: f.firmId,
        summary: `The firm's account manager ${why}: its alerts go to the shared team inbox until it is reassigned.`, detail: { accountManager: staffId, alertsTo: "team-inbox" },
        before: { accountManagerActive: true }, after: { accountManagerActive: false } });
    }
    return { firms, handover: firms.length ? { firms, eligible: await eligibleManagers(tx, staffId) } : null };
  }

  /** SA-7-12: give and remove roles (never one's own; the Owner role by an Owner with a reason; the floor). */
  changeRoles(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      SystemStaffAccess.knownId(id);   // R1.10 A4: a malformed id is the one not-found, before the body is read (PF-28)
      const to: string[] = parseInput(RolesBody, input).roles;
      if (id.toLowerCase() === actor.staffId) forbidden("Nobody changes their own roles. Ask another Platform Owner.", "OWN_ROLES");
      const t = await this.target(tx, id), from = SystemStaffAccess.rolesOf(t);
      const added = to.filter((r) => !from.includes(r)), removed = from.filter((r) => !to.includes(r));
      SystemStaffAccess.ownerRole(actor, added.includes(OWNER) || removed.includes(OWNER), line.reason);
      if (removed.includes(OWNER) && t.status === "ACTIVE") await SystemStaffAccess.lastOwner(tx, t.id);
      // QA-887: a grant ends at the later of now and its own start, worked out by the database (granted_at keeps microseconds,
      // a JS date does not), so a grant dated by the database's clock after this app's clock never trips
      // plat_system_role_grant_ends_later (a 500).
      if (removed.length) await tx.$executeRaw`update plat_system_role_grant set ended_at = greatest(${now}::timestamptz, granted_at) where staff_id = ${t.id}::uuid and ended_at is null and role_code = any(${removed}::text[])`;
      if (added.length) await tx.platSystemRoleGrant.createMany({ data: added.map((roleCode) => ({ staffId: t.id, roleCode, grantedAt: now })) });
      // Breaker r1 M1: losing the last Owner or Admin role makes them an inactive account manager, as a deactivation does.
      const am = (r: string[]) => r.some((x) => (AM_ROLES as readonly string[]).includes(x));
      const lost = t.status === "ACTIVE" && am(from) && !am(to) ? await SystemStaffAccess.fallBack(tx, t.id, `ourstaff:${actor.staffId}`, "is no longer a Platform Owner or Admin") : null;
      return { result: { staffId: t.id, roles: to, changed: added.length + removed.length > 0, ...(lost?.firms.length ? { accountManagerOf: lost.firms, handover: lost.handover } : {}) },
        target: { staffId: t.id, before: { roles: from }, after: { roles: to }, ...(lost?.firms.length ? { accountManagerOf: lost.firms.map((f) => f.firmId) } : {}) } };
    }, { use: STAFF_ROLES });
  }

  /** SA-7-22: deactivated, every session ended at once (a reason; step-up; not oneself; the floor); the password and the
   *  second step destroyed and any support session ended, in the same transaction; SA-7-30: never blocked for an account
   *  manager, whose firms are listed for the handover prompt, each with its fallback line. */
  deactivate(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      parseInput(ReasonBody, input);
      SystemStaffAccess.notSelf(actor, id, "deactivates");
      const t = await this.target(tx, id);
      SystemStaffAccess.privileged(actor, t);
      if (t.status === "DEACTIVATED") problem(409, "Already deactivated", "This person is already deactivated.", { code: "ALREADY_DEACTIVATED" });
      if (t.grants.some((g) => g.roleCode === OWNER)) await SystemStaffAccess.lastOwner(tx, t.id);
      await tx.platSystemStaff.update({ where: { id: t.id }, data: { status: "DEACTIVATED", sessionsEndedAt: now } });
      const factors = await this.admin.destroyFactors(tx, t.id);   // throws: the whole deactivation is undone (one transaction)
      const by = `ourstaff:${actor.staffId}`;
      const ended = await tx.$queryRaw<{ id: string; firm_id: string }[]>`select id::text as id, firm_id::text as firm_id from plat_support_session_end_for_staff(${t.id}::uuid, 'deactivated')`;
      for (const s of ended) {
        await touchFirm(tx, s.firm_id);
        await auditEvent.record(tx, { firmId: s.firm_id, actor: by, action: "platform.support_session.ended", entity: "plat_support_session", entityKey: s.id,
          summary: "ExpatReady support's session in this firm ended: the staff member was deactivated.", detail: { supportSessionId: s.id, endReason: "deactivated" }, before: { ended: false }, after: { ended: true } });
      }
      // SA-7-30: their firms show "account manager inactive" to our staff and route alerts to the team inbox until reassigned.
      const { firms, handover } = await SystemStaffAccess.fallBack(tx, t.id, by, "was deactivated");
      return { result: { staffId: t.id, status: "DEACTIVATED" as const, factorsDestroyed: factors, supportSessionsEnded: ended.length, accountManagerOf: firms, handover },
        target: { staffId: t.id, before: { status: t.status }, after: { status: "DEACTIVATED", sessionsEndedAt: now.toISOString(), factorsDestroyed: factors, supportSessionsEnded: ended.map((s) => s.id), accountManagerOf: firms.map((f) => f.firmId) } } };
    }, { use: STAFF_DEACTIVATE });
  }

  /** SA-7-23: active again as a new hire: the domain checked again, the stand-in's old password and second step gone, and a
   *  fresh invite sent (sessions from before stay ended; the person signs in after setting up through the new link). */
  reactivate(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      SystemStaffAccess.knownId(id);
      parseInput(ReasonBody, input);
      SystemStaffAccess.notSelf(actor, id, "reactivates");
      const links = this.linkOrRefuse(), t = await this.target(tx, id);
      if (t.status === "ACTIVE") problem(409, "Already active", "This person is already active.", { code: "ALREADY_ACTIVE" });
      await links.mustBeApproved(t.email);
      await tx.platSystemStaff.update({ where: { id: t.id }, data: { status: "ACTIVE" } });
      const cleared = await tx.platSystemStaffCredential.deleteMany({ where: { staffId: t.id } });
      // Breaker r1 M2: a new hire manages no firm: the firms still on them are released (each its line), never silently theirs again.
      const released = await firmsManagedBy(tx, t.id);
      for (const f of released) {
        await touchFirm(tx, f.firmId);
        await tx.platformFirmAccountManager.delete({ where: { firmId: f.firmId }, select: { firmId: true } });
        await auditEvent.record(tx, { firmId: f.firmId, actor: `ourstaff:${actor.staffId}`, action: "platform.firm.account_manager_released", entity: "platform_firm", entityKey: f.firmId,
          summary: "The firm's former account manager was reactivated as a new hire, so the firm has no account manager; its alerts go to the shared team inbox until one is set.", detail: { accountManager: t.id, alertsTo: "team-inbox" },
          before: { accountManager: t.id }, after: { accountManager: null } });
      }
      const sent = await links.issue(tx, t, actor.staffId, "REACTIVATE", now);
      return { result: { staffId: t.id, status: "Invited" as const, inviteExpiresAt: sent.expiresAt }, target: { staffId: t.id, before: { status: t.status }, after: { status: "ACTIVE", inviteId: sent.inviteId, oldMethodsCleared: cleared.count > 0, ...(released.length ? { accountManagerReleased: released.map((f) => f.firmId) } : {}) } }, after: sent.dispatch };
    }, { mail: true });
  }

  /** SA7-D5: end every session the person has (an Admin may, except on a privileged target). */
  endAllSessions(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      SystemStaffAccess.knownId(id);
      parseInput(ReasonBody, input);
      const t = await this.target(tx, id);
      SystemStaffAccess.privileged(actor, t);
      await SystemStaffAccess.endSessions(tx, t.id, now);
      return { result: { staffId: t.id, sessionsEndedAt: now.toISOString() }, target: { staffId: t.id, before: { sessionsEndedAt: t.sessionsEndedAt?.toISOString() ?? null }, after: { sessionsEndedAt: now.toISOString() } } };
    });
  }

  /** SA-7-31, SA7-D21: Reset MFA (Owner only, never oneself, identity verified, a reason, step-up): sessions end at once;
   *  the fresh second step at the next sign-in is the pool's (identity admin port). */
  resetMfa(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.change(actor, line, async (tx, now) => {
      const b = parseInput(ResetMfaBody, input);
      SystemStaffAccess.notSelf(actor, id, "resets the second step");
      if (b.verified !== true) problem(400, "Verify who they are first", "Confirm you verified the person's identity another way (verified: true).", { code: "IDENTITY_NOT_VERIFIED" });
      const t = await this.target(tx, id);
      if (t.status !== "ACTIVE") problem(409, "Not active", "Reset the second step only for an active staff member.", { code: "STAFF_NOT_ACTIVE" });
      await SystemStaffAccess.endSessions(tx, t.id, now);
      return { result: { staffId: t.id, secondStepReset: true }, target: { staffId: t.id, before: { sessionsEndedAt: t.sessionsEndedAt?.toISOString() ?? null }, after: { secondStepReset: true, sessionsEndedAt: now.toISOString() } } };
    });
  }
}
