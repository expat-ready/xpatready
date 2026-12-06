// PF-117 part 2 (R1.117; SA-2-26, SA-7-30): a firm's account manager.
// * A firm has at most one: an active ExpatReady staff member with the Platform Owner or Admin role (SR-Q3; the database
//   checks it too: platform_firm_account_manager_eligible). Our Owner or Admin (system/firm:edit, the key that edits a firm
//   record, as PF-118's Demo marker) sets or reassigns it on the firm record, with an optional reason: one line on the
//   firm's trail (actor ourstaff:<id>, before and after) and our console's line, in one transaction.
// * Deactivating an account manager is never blocked (SA-7-30): the deactivation (staff.ts) lists their firms for the
//   handover prompt and writes each firm's fallback line (alerts to the shared team inbox until reassigned).
// * The handover (POST /api/system/staff/:id/handover, system/firm:edit, step-up: a staff access change, SA-7-10) moves the
//   chosen firms (all of them when none are named: "Move all N firms to ___", R9-23) to another eligible staff member, one
//   line per firm. To anyone else (a Support member, a deactivated person, the same person) it is refused, nothing moved.
// * While a firm's account manager is deactivated (or no longer an Owner or Admin), our firm record shows "account manager inactive" (AM_INACTIVE): our
//   staff only. No firm route reads this module, and a firm's session cannot read our staff's table.
// * PF-15's storage alert goes to the active account manager when there is one (entitlements/storage.ts reads it through
//   platform_firm_account_manager_inbox); else to the team inbox, a fallback for an inactive one audited there.
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { Db } from "../../core.ts";
import { asBypass, touchFirm, type BypassUse } from "../firm-scope.ts";
import { parseInput, strict } from "../http/input.ts";
import { problem, unauthorized } from "../identity/keys.ts";
import { REASON_MAX, SYSTEM_ROLES, type SystemStaffContext } from "../system-identity/keys.ts";
import type { SystemIdentity } from "../system-identity/service.ts";
import type { CallLine } from "../system-identity/staff.ts";
import { ACCOUNT_MANAGER_HANDOVER, ACCOUNT_MANAGER_SET } from "./account-manager.bypass.ts";

type Tx = Prisma.TransactionClient;
/** The words our staff see on a firm whose account manager is deactivated (SA-7-30, SA-2-26). */
export const AM_INACTIVE = "account manager inactive";
/** SA-2-26 (SR-Q3, SA-7-47): the roles an account manager holds one of. */
export const AM_ROLES = ["platform-owner", "platform-admin"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = z.string().regex(UUID, "an id").transform((v) => v.toLowerCase());
const REASON = z.string().max(REASON_MAX * 4).optional();
export const SetBody = strict({ staffId: ID, reason: REASON });
export const HandoverBody = strict({ to: ID, firms: z.array(ID).min(1, "Choose at least one firm, or leave the list out to move them all.").max(500).optional(), reason: REASON });

export type AccountManagerView = { staffId: string; name: string; active: boolean; note: string | null };
export type ManagedFirm = { firmId: string; name: string };
export type Eligible = { staffId: string; name: string; roles: string[] };

/** The firm's account manager as our staff see it (null: none). Read on a bypass transaction (our console). */
export async function accountManagerOf(tx: Tx, firmId: string): Promise<AccountManagerView | null> {
  // Active: ACTIVE and still an Owner or Admin (review r1: one who lost the role counts as inactive, as in the inbox definer).
  const [r] = await tx.$queryRaw<{ staffId: string; name: string; active: boolean }[]>`
    select a.staff_id::text as "staffId", s.display_name as name,
           (s.status::text = 'ACTIVE' and exists (select 1 from plat_system_role_grant g where g.staff_id = s.id and g.ended_at is null and g.role_code in ('platform-owner', 'platform-admin'))) as active
      from platform_firm_account_manager a join plat_system_staff s on s.id = a.staff_id where a.firm_id = ${firmId}::uuid`;
  if (!r) return null;
  const active = r.active;
  return { staffId: r.staffId, name: r.name, active, note: active ? null : AM_INACTIVE };
}

/** The firms one staff member manages, by name (the handover prompt's list). */
export function firmsManagedBy(tx: Tx, staffId: string): Promise<ManagedFirm[]> {
  return tx.$queryRaw<ManagedFirm[]>`
    select a.firm_id::text as "firmId", f.operating_name as name from platform_firm_account_manager a
      join platform_firm f on f.id = a.firm_id where a.staff_id = ${staffId}::uuid order by f.operating_name, a.firm_id`;
}

/** The staff the handover prompt offers: active, holding the Platform Owner or Admin role (SA-7-47), not `except`. */
export async function eligibleManagers(tx: Tx, except?: string): Promise<Eligible[]> {
  const people = await tx.platSystemStaff.findMany({ where: { status: "ACTIVE", grants: { some: { endedAt: null, roleCode: { in: [...AM_ROLES] } } }, ...(except ? { id: { not: except } } : {}) },
    orderBy: [{ displayName: "asc" }, { id: "asc" }], select: { id: true, displayName: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
  return people.map((p) => ({ staffId: p.id, name: p.displayName, roles: p.grants.map((g) => g.roleCode).filter((r) => Object.hasOwn(SYSTEM_ROLES, r)).sort() }));
}

const notFound = (what: string): never => problem(404, "Not found", what, { code: "NOT_FOUND" });
const notEligible = (): never => problem(422, "Not an eligible account manager", "An account manager is an active ExpatReady staff member with the Platform Owner or Admin role. Choose one of them. Nothing was changed.",
  { code: "ACCOUNT_MANAGER_NOT_ELIGIBLE", fields: { staffId: "Choose an active Platform Owner or Admin." } });

export class AccountManagers {
  constructor(private readonly d: { db: Db; identity: Pick<SystemIdentity, "audit">; audit: AuditPort<Tx>; now: () => Date }) {}

  /** One change on a bypass use: the staff changes' lock (staff.ts: a deactivation and this never cross), the change, our
   *  console's ALLOWED line in the transaction; or one REFUSED line once it is undone. */
  private async change<T>(use: BypassUse, c: SystemStaffContext, line: CallLine, fn: (tx: Tx) => Promise<{ result: T; target: Record<string, unknown> }>): Promise<T> {
    try {
      return await asBypass(use, () => this.d.db.$transaction(async (tx) => {
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext('plat_system_staff_access'))`;
        // Breaker r1 m1, r2 m2: the caller again, under the lock (as staff.ts): deactivated or signed out meanwhile → refused;
        // their roles changed meanwhile → 409 ROLES_CHANGED, nothing saved.
        const me = await tx.platSystemStaff.findUnique({ where: { id: c.staffId }, select: { status: true, sessionsEndedAt: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
        if (me?.status !== "ACTIVE" || (me.sessionsEndedAt && c.authTime * 1000 <= me.sessionsEndedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
        if (me.grants.map((g) => g.roleCode).sort().join() !== [...c.roles].sort().join()) problem(409, "Your roles changed", "Your roles changed while this was being sent. Nothing was saved; try again.", { code: "ROLES_CHANGED" });
        const done = await fn(tx);
        await this.d.identity.audit({ ...line, target: { ...line.target, ...done.target }, outcome: "ALLOWED", code: null }, tx);
        return done.result;
      }));
    } catch (e) {
      await this.d.identity.audit({ ...line, outcome: "REFUSED", code: (e as { response?: { code?: string } })?.response?.code ?? "ERROR" });
      throw e;
    }
  }

  private static async eligible(tx: Tx, staffId: string): Promise<{ id: string; displayName: string }> {
    const p = await tx.platSystemStaff.findFirst({ where: { id: staffId, status: "ACTIVE", grants: { some: { endedAt: null, roleCode: { in: [...AM_ROLES] } } } }, select: { id: true, displayName: true } });
    return p ?? notEligible();
  }

  /** PUT /api/system/firms/:id/account-manager { staffId, reason? }: set or reassign (SA-2-26). */
  set(c: SystemStaffContext, line: CallLine, rawFirmId: string, body: unknown) {
    return this.change(ACCOUNT_MANAGER_SET, c, line, async (tx) => {
      if (typeof rawFirmId !== "string" || !UUID.test(rawFirmId)) notFound("No such firm.");
      const firmId = rawFirmId.toLowerCase(), b = parseInput(SetBody, body ?? {});
      const [f] = await tx.$queryRaw<{ id: string }[]>`select id::text from platform_firm where id = ${firmId}::uuid for no key update`;
      if (!f) notFound("No such firm.");
      const to = await AccountManagers.eligible(tx, b.staffId);
      await touchFirm(tx, firmId);
      const before = await tx.platformFirmAccountManager.findUnique({ where: { firmId }, select: { staffId: true } });
      if (before?.staffId === to.id) problem(409, "Already the account manager", `${to.displayName} is already this firm's account manager. Nothing was changed.`, { code: "ALREADY_ACCOUNT_MANAGER" });
      const now = this.d.now(), by = `ourstaff:${c.staffId}`;
      await tx.platformFirmAccountManager.upsert({ where: { firmId }, create: { firmId, staffId: to.id, assignedBy: by, assignedAt: now }, update: { staffId: to.id, assignedBy: by, assignedAt: now }, select: { firmId: true } });
      await this.d.audit.record(tx, { firmId, actor: by, action: before ? "platform.firm.account_manager_reassigned" : "platform.firm.account_manager_set", entity: "platform_firm", entityKey: firmId,
        summary: before ? "ExpatReady reassigned the firm's account manager" : "ExpatReady set the firm's account manager", detail: { accountManager: to.id },
        before: { accountManager: before?.staffId ?? null }, after: { accountManager: to.id } });
      return { result: { firmId, accountManager: { staffId: to.id, name: to.displayName, active: true, note: null } }, target: { firmId, before: before?.staffId ?? null, after: to.id } };
    });
  }

  /** POST /api/system/staff/:id/handover { to, firms?, reason? }: the chosen firms (all when none are named) of staff member
   *  :id move to `to`, one firm-trail line each (SA-2-26, SA-7-30). */
  handover(c: SystemStaffContext, line: CallLine, rawFromId: string, body: unknown) {
    return this.change(ACCOUNT_MANAGER_HANDOVER, c, line, async (tx) => {
      if (typeof rawFromId !== "string" || !UUID.test(rawFromId)) notFound("No ExpatReady staff member has that id.");
      const from = rawFromId.toLowerCase(), b = parseInput(HandoverBody, body ?? {});
      if (!(await tx.platSystemStaff.findUnique({ where: { id: from }, select: { id: true } }))) notFound("No ExpatReady staff member has that id.");
      if (b.to === from) notEligible();
      const to = await AccountManagers.eligible(tx, b.to);
      const theirs = await firmsManagedBy(tx, from);
      const chosen = b.firms ? [...new Set(b.firms)] : theirs.map((f) => f.firmId);
      const stray = chosen.filter((f) => !theirs.some((t) => t.firmId === f));
      if (stray.length) problem(422, "Not their firm", `${stray.length === 1 ? "One firm is" : `${stray.length} firms are`} not managed by this person: ${stray.slice(0, 5).join(", ")}${stray.length > 5 ? ` and ${stray.length - 5} more` : ""}. Nothing was moved.`, { code: "NOT_THEIR_FIRM", fields: { firms: "Choose only firms this person manages." } });
      if (!chosen.length) problem(409, "No firms to hand over", "This person manages no firms. Nothing was moved.", { code: "NO_FIRMS" });
      const now = this.d.now(), by = `ourstaff:${c.staffId}`;
      for (const firmId of chosen) {
        await touchFirm(tx, firmId);
        await tx.platformFirmAccountManager.update({ where: { firmId }, data: { staffId: to.id, assignedBy: by, assignedAt: now }, select: { firmId: true } });
        await this.d.audit.record(tx, { firmId, actor: by, action: "platform.firm.account_manager_reassigned", entity: "platform_firm", entityKey: firmId,
          summary: "ExpatReady handed the firm to a new account manager", detail: { accountManager: to.id, handover: true }, before: { accountManager: from }, after: { accountManager: to.id } });
      }
      const moved = theirs.filter((f) => chosen.includes(f.firmId));
      return { result: { from, to: { staffId: to.id, name: to.displayName }, moved, left: theirs.filter((f) => !chosen.includes(f.firmId)) }, target: { staffId: from, to: to.id, firms: chosen } };
    });
  }
}
